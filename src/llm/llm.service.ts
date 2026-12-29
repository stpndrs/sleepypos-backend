import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generateFaqReply(userMessage: string): Promise<string> {
    const baseUrl = (process.env.LLM_API_URL || '').trim().replace(/\/+$/, '');
    const apiKey = (process.env.LLM_API_KEY || '').trim();
    const model = (process.env.LLM_MODEL || '').trim();

    if (!baseUrl || !apiKey || !model) {
      throw new ServiceUnavailableException(
        'Layanan asisten belum dikonfigurasi',
      );
    }

    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;
    const products = await this.prisma.products.findMany({
      select: {
        name: true,
        price: true,
        stock: true,
        description: true,
      },
    });

    const systemPrompt = this.buildSystemPrompt(products);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          max_tokens: 500,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage.trim() },
          ],
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const name = (error as { name?: string })?.name;
      this.logger.error(`Permintaan asisten gagal: ${name ?? 'unknown'}`);
      if (name === 'TimeoutError') {
        throw new GatewayTimeoutException(
          'Layanan asisten terlalu lama merespons',
        );
      }
      throw new BadGatewayException('Layanan asisten sedang tidak tersedia');
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      this.logger.warn(
        `Provider asisten mengembalikan status ${response.status}: ${errorBody.slice(0, 500)}`,
      );
      throw new BadGatewayException('Layanan asisten sedang tidak tersedia');
    }

    let data: any;
    try {
      data = await response.json();
    } catch {
      throw new BadGatewayException('Respons layanan asisten tidak valid');
    }

    const rawContent =
      typeof data?.choices?.[0]?.message?.content === 'string'
        ? data.choices[0].message.content
        : '';
    const reply = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    if (!reply) {
      throw new BadGatewayException('Layanan asisten mengembalikan respons kosong');
    }

    return reply;
  }

  private buildSystemPrompt(
    products: Array<{
      name: string;
      price: unknown;
      stock: number;
      description?: string | null;
    }>,
  ): string {
    const catalogLines = products.length
      ? products
          .map((p) => {
            const price = Number(p.price).toLocaleString('id-ID');
            const info = p.description ? ` | Info: ${p.description}` : '';
            return `- ${p.name} | Harga: Rp${price} | Stok: ${p.stock}${info}`;
          })
          .join('\n')
      : 'Belum ada produk terdaftar saat ini.';

    return [
      'Kamu adalah asisten FAQ resmi SleepyPOS untuk pelanggan di landing page.',
      'Gunakan Bahasa Indonesia yang ramah, ringkas, dan jelas.',
      'Jawab HANYA berdasarkan data katalog di bawah ini.',
      'Jangan pernah mengarang harga, promo, varian, atau ketersediaan stok.',
      'Jangan pertanyaan berada di luar konteks produk atau datanya tidak tersedia, sampaikan dengan jujur bahwa informasi tersebut belum tersedia dan arahkan pelanggan untuk menghubungi kontak resmi toko.',
      '',
      'DATA KATALOG PRODUK:',
      catalogLines,
    ].join('\n');
  }
}