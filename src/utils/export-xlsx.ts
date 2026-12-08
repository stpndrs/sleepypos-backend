import ExcelJS, { Column } from "exceljs";
import { Response } from "express";
import * as PDFTable from "pdfkit-table";
const PDFDocument = (PDFTable as any).default || PDFTable;

export interface ExportField<T = object> {
    header: string;
    key: keyof T & string;
    width?: number;
}

export type ExportFormat = "xlsx" | "csv" | "pdf";

export interface ExportFileOptions<T extends object> {
    res: Response;
    items: T[];
    fields: ExportField<T>[];
    format?: ExportFormat;
    fileName?: string;
    sheetName?: string;
    title?: string; // Judul header di dalam PDF
}

export const transformExportData = <T extends object>(
    items: T[],
    fields: ExportField<T>[],
): Record<string, unknown>[] => {
    return items.map((item) => {
        const result: Record<string, unknown> = {};

        fields.forEach((field) => {
            result[field.key] = (item as Record<string, unknown>)[field.key];
        });

        return result;
    });
};

export const buildWorksheetColumns = <T extends object>(
    fields: ExportField<T>[],
): Partial<Column>[] => {
    return fields.map((field) => ({
        header: field.header,
        key: field.key,
        width: field.width ?? 20,
    }));
};

export const generateCsv = <T extends object>(
    items: Record<string, unknown>[],
    fields: ExportField<T>[],
): string => {
    const headers = fields.map((field) => field.header).join(",");

    const rows = items.map((item) =>
        fields
            .map((field) => {
                const value = item[field.key] ?? "";
                return `"${String(value).replace(/"/g, '""')}"`;
            })
            .join(","),
    );

    return [headers, ...rows].join("\n");
};

export const exportFile = async <T extends object>({
    res,
    items,
    fields,
    format = "xlsx",
    fileName = "export",
    sheetName = "Sheet1",
    title = "Laporan Data",
}: ExportFileOptions<T>): Promise<Response | void> => {
    const exportData = transformExportData(items, fields);

    if (format === "xlsx") {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet(sheetName);

        worksheet.columns = buildWorksheetColumns(fields);
        worksheet.addRows(exportData);

        worksheet.getRow(1).font = {
            bold: true,
        };

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileName}.xlsx"`,
        );

        await workbook.xlsx.write(res);
        return res.end();
    }

    if (format === "csv") {
        const csvContent = generateCsv(exportData, fields);

        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileName}.csv"`,
        );

        return res.end(csvContent);
    }

    if (format === "pdf") {
        const doc = new PDFDocument({
            margin: 20,
            size: "A4",
            layout: "landscape", // Landscape agar tabel muat banyak kolom
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileName}.pdf"`,
        );

        // Pipe stream PDF langsung ke response Express
        doc.pipe(res);

        // Hitung proporsi lebar kolom otomatis agar pas dengan lebar halaman A4 Landscape (~800pt)
        const availableWidth = doc.page.width - 40; // dikurangi margin kiri & kanan (20 + 20)
        const totalFieldWidth = fields.reduce((sum, f) => sum + (f.width ?? 20), 0);

        const headers = fields.map((field) => ({
            label: field.header,
            property: field.key,
            width: Math.floor(((field.width ?? 20) / totalFieldWidth) * availableWidth),
            renderer: (value: unknown) => {
                if (value === null || value === undefined) return "-";
                if (typeof value === "number") return value.toLocaleString("id-ID");
                return String(value);
            },
        }));

        const datas = exportData.map((row) => {
            const stringRow: Record<string, string> = {};
            fields.forEach((field) => {
                const val = row[field.key];
                stringRow[field.key] = val !== null && val !== undefined ? String(val) : "-";
            });
            return stringRow;
        });

        await doc.table(
            {
                title: title,
                subtitle: `Dicetak pada: ${new Date().toLocaleString("id-ID")}`,
                headers,
                datas,
            },
            {
                prepareHeader: () => doc.font("Helvetica-Bold").fontSize(7),
                prepareRow: () => doc.font("Helvetica").fontSize(7),
            },
        );

        doc.end();
        return;
    }

    throw new Error(`Unsupported export format: ${format}`);
};