import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LlmService {
  constructor(private readonly prisma: PrismaService) {}

  async generateFaqReply(userMessage: string): Promise<string> {
    const baseUrl = (process.env.LLM_API_URL || '').trim().replace(/\/+$/, '');
    const apiKey = (process.env.LLM_API_KEY || '').trim();
    const model = (process.env.LLM_MODEL || '').trim();

    if (!baseUrl || !apiKey || !model) {
      throw new Error(
        'Konfigurasi Groq di .env belum lengkap (LLM_API_URL, LLM_API_KEY, LLM_MODEL)',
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

    const response = await fetch(endpoint, {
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
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(`Groq mengembalikan status ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    const rawContent =
      typeof data?.choices?.[0]?.message?.content === 'string'
        ? data.choices[0].message.content
        : '';
    const reply = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    if (!reply) {
      throw new Error('Groq mengembalikan respons kosong');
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