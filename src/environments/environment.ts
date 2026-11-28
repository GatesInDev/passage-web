export const environment = {
  production: false,
  /*
   * Relativo, como em produção: o dev-server repassa /api para o backend
   * (proxy.conf.json), então o navegador não faz chamada entre origens.
   */
  apiUrl: '/api/v1'
};
