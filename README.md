# Sonhar Imóveis

Site acadêmico da imobiliária **Sonhar Imóveis**, com atuação na Zona Sul de Natal e em Nova Parnamirim.

> Mais que imóveis, conquistamos sonhos com você.

## Páginas

As rotas públicas não usam `.html`:

- `/` — página inicial
- `/sobre` — missão, visão, valores, atuação e equipe
- `/imoveis` — catálogo e mapa

Os arquivos-fonte continuam `index.html`, `sobre.html` e `imoveis.html`. No `npm run dev` e no nginx de produção, um pedido a `/imoveis.html` redireciona para `/imoveis`.

## Como executar

Desenvolvimento com recarga automática:

```bash
npm install
npm run dev
```

Build de produção local, sem Docker:

```bash
npm run build
npm run preview
```

## Docker

O `docker-compose.yml` é o que o EasyPanel usa na VPS: um serviço `web` (nginx na porta 80) na rede externa `easypanel`. Não há banco nem scheduler — o site é estático e o build do Vite acontece na imagem.

Ambiente local, na mesma imagem, publicado só em localhost:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build
```

O site fica em http://127.0.0.1:8090. Para encerrar: `docker compose -f docker-compose.yml -f docker-compose.local.yml down`.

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
