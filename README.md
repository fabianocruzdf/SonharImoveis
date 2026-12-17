# Sonhar Imóveis

Site acadêmico da imobiliária **Sonhar Imóveis**, com atuação na Zona Sul de Natal e em Nova Parnamirim.

> Mais que imóveis, conquistamos sonhos com você.

## Páginas

As rotas públicas não usam `.html`:

- `/` — página inicial
- `/sobre` — missão, visão, valores, atuação e equipe
- `/imoveis` — catálogo e mapa

Os arquivos-fonte continuam `index.html`, `sobre.html` e `imoveis.html`. No desenvolvimento e em produção, um pedido a `/imoveis.html` redireciona para `/imoveis`. O painel da equipe fica em `/adm` e não aparece no menu público.

## Como executar

Desenvolvimento com recarga automática:

```bash
npm install
npm run dev
```

O Vite serve as páginas e encaminha `/api`, `/uploads` e `/health` ao Express (`apiMiddleware` em `server/app.js`). Os dados ficam em `DATA_DIR` (padrão `./data`): o SQLite `sonhar.db` e as fotos enviadas em `uploads/`.

As variáveis estão em `.env.example`. Na primeira subida, se ainda não houver colaboradores e `ADMIN_EMAIL` e `ADMIN_PASSWORD` estiverem preenchidos, o administrador é criado. Se a tabela de imóveis estiver vazia, o catálogo de `src/data/imoveis.json` é importado. Com registros já gravados, esse passo não se repete.

- `GEMINI_API_KEY` — sem essa chave, a marca d'água das fotos continua e o corretor escreve o título e a descrição
- `GEMINI_MODEL` — padrão `gemini-2.5-flash`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `DATA_DIR` — padrão `./data`

No Node 22 o módulo `node:sqlite` ainda é experimental. Os scripts `dev`, `build`, `preview` e `start` já passam `--experimental-sqlite`. No Node 24 o módulo é estável e o mesmo flag continua aceito.

Build de produção local, sem Docker:

```bash
npm run build
PORT=8080 npm start
```

O processo escuta `PORT` (padrão 80) e publica a pasta `dist/` com as mesmas URLs limpas do site.

## Docker

O `docker-compose.yml` é o que o EasyPanel usa na VPS: um serviço `web` em Node na porta 80, na rede externa `easypanel`. A imagem não usa mais nginx. O build do Vite acontece na imagem, e o processo sobe com `node:sqlite` (`NODE_OPTIONS=--experimental-sqlite`).

O banco e as fotos do painel ficam no volume `sonhar_data`, montado em `/data`. Esse volume não deve ser removido: não use `docker compose down -v` nem apague o volume.

O painel fica em `/adm`. No Compose de produção não há senha padrão — defina `ADMIN_PASSWORD` no ambiente. `GEMINI_API_KEY` também fica vazia até ser configurada; sem ela, o envio de fotos ainda aplica a marca d'água e a legenda fica para o corretor escrever.

Ambiente local, na mesma imagem, publicado só em localhost:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build
```

O site fica em http://127.0.0.1:8090 e o painel em http://127.0.0.1:8090/adm. Nesse override local, enquanto o banco ainda não tem colaboradores, o login inicial é `admin@sonharimoveis.site` / `sonhar-local`. Para encerrar, sem remover o volume: `docker compose -f docker-compose.yml -f docker-compose.local.yml down`.

No EasyPanel, crie um app Compose apontando para este repositório. O painel usa o `docker-compose.yml`, publica o serviço `web` (porta 80) e encaminha o domínio. Se a rede do painel não se chamar `easypanel`, defina `EASYPANEL_NETWORK_NAME`.

## Identidade visual

- Azul Marinho `#0B2340`
- Dourado `#D4A642`
- Bege `#E8DCC7`
- Off-white `#F8F6F1`
- Verde Sálvia `#5E7D6B`

Títulos em Montserrat SemiBold e textos em Lato Regular.

Os arquivos em `public/assets/brand/` incluem o logo principal, o lockup horizontal `logo.png` e o símbolo com fundo transparente, além das versões claras para uso sobre o azul marinho. O favicon usa o símbolo casa + estrela.

## Contato acadêmico

- (84) 99165-3336
- contato@sonharimoveis.site
- https://sonharimoveis.site
- Natal, RN
