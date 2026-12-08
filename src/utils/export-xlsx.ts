import ExcelJS, { Column } from "exceljs";
import { Response } from "express";

export interface ExportField<T = Record<string, unknown>> {
    header: string;
    key: keyof T & string;
    width?: number;
}

export type ExportFormat = "xlsx" | "csv";

export interface ExportFileOptions<T extends Record<string, unknown>> {
    res: Response;
    items: T[];
    fields: ExportField<T>[];
    format?: ExportFormat;
    fileName?: string;
    sheetName?: string;
}

export const transformExportData = <T extends Record<string, unknown>>(
    items: T[],
    fields: ExportField<T>[],
): Record<string, unknown>[] => {
    return items.map((item) => {
        const result: Record<string, unknown> = {};

        fields.forEach((field) => {
            result[field.key] = item[field.key];
        });

        return result;
    });
};

export const buildWorksheetColumns = <T extends Record<string, unknown>>(
    fields: ExportField<T>[],
): Partial<Column>[] => {
    return fields.map((field) => ({
        header: field.header,
        key: field.key,
        width: field.width ?? 20,
    }));
};

export const generateCsv = <T extends Record<string, unknown>>(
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

export const exportFile = async <T extends Record<string, unknown>>({
    res,
    items,
    fields,
    format = "xlsx",
    fileName = "export",
    sheetName = "Sheet1",
}: ExportFileOptions<T>): Promise<Response> => {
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

    throw new Error(`Unsupported export format: ${format}`);
};