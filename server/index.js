import { createApp } from './app.js'

const port = Number(process.env.PORT || 80)
const app = createApp({ serveStatic: true })
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Sonhar Imóveis ouvindo na porta ${port}`)
})

server.on('error', (err) => {
  console.error(err)
  process.exit(1)
})
