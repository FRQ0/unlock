/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  experimental: {
    serverActions: {
      bodySizeLimit: '6mb',
      // sites de clientes que mostram o delivery no próprio endereço (ex.: Sushi Höuze, salão + delivery)
      allowedOrigins: ['sushi-houze.vercel.app'],
    },
    // Volta para uma aba já aberta sem esperar o servidor (o que é salvo atualiza na hora mesmo assim)
    staleTimes: { dynamic: 60, static: 300 },
  },
  poweredByHeader: false,
};
export default nextConfig;
