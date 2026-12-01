# Passage Web

Interface do Passage para gestão de transporte rodoviário: painel, usuários, ônibus, motoristas, assentos, rotas, viagens, passagens e documentos fiscais simulados.

**Versão: 0.1.0-alpha.1.** Use com [passage-api da mesma versão](https://github.com/GatesInDev/passage-api/releases/tag/v0.1.0-alpha.1). Consulte [RELEASE.md](RELEASE.md) para escopo, limitações e roteiro de aceite.

## Requisitos

- Node.js 24, indicado em `.nvmrc`.
- npm e dependências do `package-lock.json`.
- Passage API em execução, com empresa e administrador provisionados conforme o README do backend.

O projeto usa Angular 21, TypeScript, Tailwind e Vitest.

## Desenvolvimento

```bash
npm ci
npm start
```

Abra **http://localhost:3000**. O proxy de desenvolvimento encaminha `/api` para `http://localhost:8080`, conforme `proxy.conf.json`. Não é necessário habilitar CORS para esse fluxo.

Use o login provisionado no backend. Os menus respeitam o perfil, mas a API é responsável pela autorização e pelo isolamento dos dados.

## Testes e build

```bash
npm run test:ci
npm run build
```

`test:ci` executa a suíte uma vez, com um worker para manter o consumo de recursos previsível. `npm test` continua disponível para desenvolvimento interativo.

O build de produção fica em `dist/web`, contendo `browser` e `server`. O login é pré-renderizado e as telas autenticadas são renderizadas no navegador. O CI executa instalação pelo lockfile, testes e build, e disponibiliza o pacote como artefato.

## Executar o build

Na raiz do repositório, depois do build:

```bash
npm run serve:ssr:web
```

O servidor Node atende em `4000`, configurável por `PORT`. No pacote extraído da release:

```bash
node server/server.mjs
```

O frontend chama `/api/v1` na mesma origem. **O servidor Node não encaminha chamadas para o backend por conta própria.** Para usar o build, configure um proxy reverso que encaminhe `/api/` para a API e as demais rotas para o Node. Há um exemplo em [deploy/nginx.conf](deploy/nginx.conf), para Nginx executado no mesmo host dos dois serviços.

O exemplo atende em `http://localhost` e usa API em `8080` e Node em `4000`. Ajuste endereços, domínio e TLS conforme o ambiente. `127.0.0.1` refere-se ao host em que o Nginx roda; em containers, configure os nomes dos serviços da rede.

## Perfis e navegação

- ADMIN e FLEET_MANAGER gerenciam a operação da própria empresa conforme suas permissões.
- TICKET_SELLER consulta viagens da empresa e assentos, vende e altera passagens e consulta documentos fiscais.
- INSPECTOR consulta os dados necessários ao fluxo de fiscalização permitido pela API.
- CUSTOMER consulta o catálogo de rotas e viagens.

Ônibus e motoristas são criados na empresa do usuário logado, sem seletor de empresa. O bilheteiro pode consultar a poltrona da passagem sem receber acesso às telas de gestão da frota.

## Contribuição

Crie branches a partir de `develop`, execute testes e build e envie PRs para `develop`. Preserve os componentes de `src/app/shared`, os serviços existentes e os contratos da API. Não coloque credenciais ou tokens no código, no build ou nas notas da release.

O frontend e o backend devem ser atualizados como um par. Ao instalar esta alpha, aplique o backend primeiro.
