const baseUrl = (process.env.LLM_API_URL || '').trim().replace(/\/+$/, '');
if (!baseUrl || !process.env.LLM_API_KEY || !process.env.LLM_MODEL) {
  console.error('Variabel .env belum terbaca lengkap.');
  process.exit(1);
}

const endpoint = baseUrl.endsWith('/chat/completions')
  ? baseUrl
  : `${baseUrl}/chat/completions`;

fetch(endpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.LLM_API_KEY}`,
  },
  body: JSON.stringify({
    model: process.env.LLM_MODEL,
    temperature: 0.2,
    messages: [
      { role: 'user', content: 'Halo, saya mau pesan chesecuit apakah stock nya  masih ada?' },
    ],
  }),
})
  .then(async (res) => {
    console.log('Status:', res.status);
    console.log(await res.text());
  })
  .catch(console.error);