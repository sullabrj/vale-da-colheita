// esconde o arquivo de configuração do Cloudflare (ele vai junto do site, mas não precisa ser lido por ninguém)
export const onRequest = () => new Response('Não encontrado', { status: 404 });
