// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: true },
  runtimeConfig: {
    public: {
      // Base URL of the NestJS backend. Override with NUXT_PUBLIC_API_BASE.
      apiBase: 'http://localhost:3001',
    },
  },
  devServer: {
    port: 3000,
  },
});
