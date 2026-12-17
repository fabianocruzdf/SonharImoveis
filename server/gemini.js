const AVISO_FALHA = 'Não foi possível gerar a legenda agora. As fotos já têm a marca d\'água; escreva o título e a descrição.'
const AVISO_FALHA_SEM_FOTO = 'Não foi possível gerar a legenda agora. Escreva o título e a descrição.'

function avisoSemChave(temFotos) {
  if (temFotos) {
    return 'A chave da IA não está configurada. As fotos já têm a marca d\'água; escreva o título e a descrição.'
  }
  return 'A chave da IA não está configurada. Escreva o título e a descrição.'
}

function avisoFalha(temFotos) {
  return temFotos ? AVISO_FALHA : AVISO_FALHA_SEM_FOTO
}

function linha(valor) {
  if (valor === undefined || valor === null || valor === '') return '(não informado)'
  if (Array.isArray(valor)) return valor.length ? valor.join(', ') : '(não informado)'
  return String(valor)
}

export function promptLegenda(fields) {
  const dados = [
    ['Finalidade', fields.finalidade],
    ['Tipo', fields.tipo],
    ['Bairro', fields.bairro],
    ['Cidade', fields.cidade],
    ['Endereço', fields.endereco],
    ['Preço', fields.preco],
    ['Condomínio', fields.condominio],
    ['Área (m²)', fields.area],
    ['Quartos', fields.quartos],
    ['Banheiros', fields.banheiros],
    ['Vagas', fields.vagas],
    ['Comodidades', fields.comodidades],
    ['Destaque', fields.destaque ? 'sim' : 'não'],
  ].map(([nome, valor]) => `- ${nome}: ${linha(valor)}`).join('\n')

  return `Você redige anúncios da imobiliária Sonhar Imóveis, em Natal/RN.
Slogan: "Mais que imóveis, conquistamos sonhos com você".
A atuação é a Zona Sul de Natal e Nova Parnamirim.

Olhe as fotos e descreva somente o que elas mostram de fato (ambientes, luz, acabamento, vista, estado).
Não invente preço, área, número de quartos, banheiros ou vagas que não estejam nos dados abaixo.
Se um dado está como "(não informado)", não cite esse número.
Não mencione marca d'água nem logotipo.

Dados informados pelo corretor:
${dados}

Responda apenas com JSON válido, em português do Brasil, sem markdown:
{"titulo":"frase curta até 80 caracteres, específica ao imóvel e ao bairro","descricao":"duas a quatro frases, tom acolhedor e profissional"}`
}

function lerJsonModelo(text) {
  const trimmed = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('resposta sem JSON')
  const obj = JSON.parse(trimmed.slice(start, end + 1))
  return {
    titulo: typeof obj.titulo === 'string' ? obj.titulo.trim() : '',
    descricao: typeof obj.descricao === 'string' ? obj.descricao.trim() : '',
  }
}

export async function gerarLegenda({ fields, images }) {
  const temFotos = Array.isArray(images) && images.length > 0
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) {
    return { titulo: '', descricao: '', aviso: avisoSemChave(temFotos) }
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash'
  const parts = []
  for (const buf of images.slice(0, 4)) {
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: buf.toString('base64'),
      },
    })
  }
  parts.push({ text: promptLegenda(fields) })

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(30000),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      console.error(`Gemini respondeu ${res.status}: ${detail.slice(0, 300)}`)
      return { titulo: '', descricao: '', aviso: avisoFalha(temFotos) }
    }
    const data = await res.json()
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || '')
      .join('\n')
    const parsed = lerJsonModelo(text)
    if (!parsed.titulo && !parsed.descricao) {
      return { titulo: '', descricao: '', aviso: avisoFalha(temFotos) }
    }
    return parsed
  } catch (err) {
    console.error('Falha ao chamar o Gemini:', err.message)
    return { titulo: '', descricao: '', aviso: avisoFalha(temFotos) }
  }
}
