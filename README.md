# 📋 CMS Diárias PWA — Guia de Deploy

## O que é isso?

Um Progressive Web App (PWA) para solicitação de diárias do Conselho Municipal de Saúde de Montes Claros. Funciona no celular e no computador, pode ser instalado como app e funciona offline (a interface fica salva no dispositivo).

---

## 📁 Estrutura de arquivos

```
pwa/
├── index.html          ← Versão padrão do formulário
├── modo-facil.html     ← Versão passo a passo (leigos)
├── manifest.json       ← Configuração PWA
├── sw.js               ← Service Worker (offline)
├── css/
│   ├── style.css       ← Estilos versão padrão
│   └── modo-facil.css  ← Estilos versão fácil
├── js/
│   ├── app.js          ← Lógica principal
│   ├── mascaras.js     ← Máscaras de CPF, telefone, data
│   └── tooltips.js     ← Sistema de dicas flutuantes
├── icons/
│   ├── icon-192.png    ← Ícone PWA (você cria)
│   └── icon-512.png    ← Ícone PWA grande (você cria)
└── WebApp.gs           ← Backend Google Apps Script
```

---

## 🚀 PASSO A PASSO DE DEPLOY

### PARTE 1 — Google Apps Script (Backend)

**1.** Abra sua planilha do Google Sheets

**2.** Vá em **Extensões → Apps Script**

**3.** Crie um novo arquivo chamado `WebApp` e cole o conteúdo de `WebApp.gs`

**4.** No menu do Apps Script, execute a função `setupInicial()`
   - Isso criará as abas `_Config_PWA` e `Tags e Dicas` na planilha

**5.** Na aba `_Config_PWA` da planilha, preencha a célula B2 com o **ID da pasta do Drive** onde os documentos serão salvos
   - Para encontrar o ID: abra a pasta no Drive → o ID está na URL após `/folders/`

**6.** Publique o Web App:
   - Clique em **Implantar → Novo implante**
   - Tipo: **Web App**
   - Executar como: **Eu mesmo**
   - Quem tem acesso: **Qualquer pessoa** (necessário para o PWA funcionar)
   - Clique em **Implantar**
   - Copie a **URL do Web App** gerada

**7.** Cole essa URL no arquivo `js/app.js` na variável `GAS_URL` (linha 10) e também em `modo-facil.html` (linha com `const GAS_URL`)

---

### PARTE 2 — Frontend (Deploy do PWA)

#### Opção A — GitHub Pages (gratuito, recomendado)

**1.** Crie uma conta em [github.com](https://github.com) se não tiver

**2.** Crie um novo repositório (ex: `cms-diarias`)

**3.** Faça upload de todos os arquivos da pasta `pwa/`

**4.** Vá em **Settings → Pages → Source: main branch → Save**

**5.** Acesse: `https://seu-usuario.github.io/cms-diarias`

#### Opção B — Netlify (gratuito, mais fácil)

**1.** Acesse [netlify.com](https://netlify.com) e crie uma conta

**2.** Arraste a pasta `pwa/` inteira para a área de deploy do Netlify

**3.** Pronto! O Netlify gera uma URL automaticamente (ex: `cms-diarias.netlify.app`)

#### Opção C — Vercel

**1.** Acesse [vercel.com](https://vercel.com)

**2.** Conecte com o GitHub ou faça upload direto

**3.** Deploy automático com URL gerada

---

### PARTE 3 — Ícones do PWA

Para o PWA funcionar corretamente com ícone na tela inicial:

**1.** Crie dois arquivos PNG com o logo do CMS:
   - `icons/icon-192.png` — 192×192 pixels
   - `icons/icon-512.png` — 512×512 pixels

**2.** Você pode criar no [favicon.io](https://favicon.io) ou Canva

---

### PARTE 4 — Aba "Tags e Dicas" (opcional mas recomendado)

Após o setup, abra a aba **"Tags e Dicas"** na planilha.

A coluna **"Dica / Explicação"** já tem textos iniciais baseados no Decreto 2.620/2009. Você pode:
- Editar qualquer dica para deixar mais clara
- Deixar em branco (o botão `?` não aparece se não tiver dica)
- Adicionar orientações específicas do setor de processamento

> **Importante:** as alterações nas dicas da planilha são lidas via tooltip no PWA — basta editar a planilha e as dicas mudam automaticamente para todos os usuários.

---

## 📱 Como instalar como app no celular

**Android (Chrome):**
1. Acesse a URL do PWA no Chrome
2. Toque nos três pontos (⋮) → "Adicionar à tela inicial"

**iPhone (Safari):**
1. Acesse a URL no Safari
2. Toque no botão de compartilhar → "Adicionar à Tela de Início"

---

## 🔄 Como compartilhar com outros setores

Basta enviar o link do PWA. Não precisa instalar nada.

Exemplo de mensagem:
> "Para solicitar diárias, acesse: https://cms-diarias.netlify.app
> Você pode salvar no celular como um aplicativo."

---

## ⚙️ Personalizações rápidas

| O que mudar | Onde mexer |
|---|---|
| URL do backend | `js/app.js` linha 10 e `modo-facil.html` |
| Nome do app | `manifest.json` campo "name" |
| Cor do tema | `manifest.json` campo "theme_color" |
| Dicas dos campos | Aba "Tags e Dicas" na planilha |
| Pasta de destino dos docs | Aba "_Config_PWA" célula B2 |

---

## 🐛 Problemas comuns

**"Erro ao gerar documento"**
- Verifique se a PASTA_ID está preenchida na aba _Config_PWA
- Verifique se o Web App está publicado como "Qualquer pessoa"
- Reabra o Apps Script e republique (Implantar → Gerenciar implantações)

**"Documento gerado mas PDF está errado"**
- Normal em templates com fundo colorido. O sistema usa o renderizador fiel do Drive automaticamente.

**"Dicas não aparecem"**
- Clique no botão "💡 Dicas: ON" no topo da página
- Verifique se está usando Chrome ou Edge (Safari tem suporte limitado a alguns recursos)

---

## 🚀 Sugestões de melhorias futuras

1. **Autenticação Google** — login com conta do Google para identificar o solicitante automaticamente
2. **Histórico no PWA** — tela de "Minhas solicitações" com lista das últimas geradas
3. **Assinatura digital** — campo para o solicitante assinar diretamente no celular (canvas touch)
4. **Notificação push** — aviso quando a chefia aprovar no sistema
5. **QR Code** — gerar QR Code do documento para facilitar o envio
6. **Multi-template** — suporte a outros formulários além da diária (relatório de viagem, etc.)
7. **Dark mode** — tema escuro automático
8. **Sincronização com Drive** — carregar automaticamente dados do perfil salvo na planilha

---

*CMS Inteligente · Secretaria Executiva · Conselho Municipal de Saúde de Montes Claros · 2025*
