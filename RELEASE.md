# Passage Web 0.1.0-alpha.1

Primeira pré-release para avaliação do projeto, pareada com passage-api 0.1.0-alpha.1.

## Incluído

- Login, navegação compartilhada e painel da operação.
- Gestão de usuários da empresa, ônibus, motoristas e assentos.
- Telas de rotas, viagens, passagens e documentos fiscais.
- Cadastro de frota na empresa autenticada, sem seletor de empresa.
- Consulta da poltrona no detalhe da passagem para o bilheteiro.
- CI com testes e build, versão alinhada e instruções de execução do pacote.

## Limitações conhecidas

- Os documentos fiscais são simulados pelo backend e não têm validade fiscal real.
- O frontend depende das permissões e do tenant aplicados na API. Ocultar um menu não substitui autorização no servidor.
- O catálogo de CUSTOMER pode mostrar viagens de outras empresas; operadores veem sua própria empresa.
- A lista de poltronas não é um mapa de reservas em tempo real. A API verifica a ocupação ao vender.
- O fluxo alternativo de digitação do UUID permanece para erro 403 na consulta de assentos; com backend desta versão e tenant válido, o bilheteiro recebe as opções normalmente.
- O pacote Node exige proxy reverso para `/api`; o proxy de `npm start` só existe no servidor de desenvolvimento.
- Não há suíte de testes end-to-end com navegador configurada. Os testes automatizados de componentes e serviços não equivalem a aceite visual completo.

## Instalação

1. Instale e configure passage-api na tag `v0.1.0-alpha.1`.
2. Faça checkout da mesma tag neste repositório, execute `npm ci`, testes e build; ou extraia o pacote publicado.
3. Execute `node server/server.mjs` dentro do pacote extraído e configure o proxy conforme `deploy/nginx.conf`.
4. Faça login com um usuário provisionado no backend e confira o menu do perfil.

Para rollback, retorne o par frontend/backend à versão anterior compatível com o banco.

## Roteiro de aceite

- Abrir login e entrar com ADMIN, gerente e bilheteiro.
- Conferir a mesma navegação no painel e nas telas internas.
- Criar ônibus e motorista sem seletor de empresa; cadastrar assentos.
- Criar rota e viagem; selecionar viagem e poltrona na venda.
- Consultar o número da poltrona no detalhe da passagem como bilheteiro.
- Conferir que registros de outro tenant não aparecem para operadores.
- Consultar o documento fiscal simulado e os estados de processamento.

## Validação desta alpha

Instalação limpa pelo lockfile, 95 testes aprovados e build de produção concluído. O pacote standalone foi iniciado fora do repositório e as rotas /login e /painel e seus arquivos JavaScript responderam por HTTP.

A tag dispara novamente o CI; os pacotes e SHA256SUMS.txt são publicados pelo workflow somente após sucesso.
