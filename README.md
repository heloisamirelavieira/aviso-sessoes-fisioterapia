# Aviso automático de sessões de fisioterapia (Automação de avisos com Google Apps Script e Telegram, desenvolvida com apoio de IA)

Automação que avisa o paciente pelo Telegram, com antecedência, quando as sessões do pedido de fisioterapia estão acabando.

## O problema

O paciente leva o pedido à clínica, que registra a quantidade de sessões. O aviso de que elas estão acabando depende da atendente e às vezes chega em cima da hora.

## A solução

1. A recepção cadastra o paciente em uma planilha.
2. O sistema gera um link de cadastro de uso único.
3. O paciente abre o link no Telegram e decide se aceita receber avisos.
4. O script calcula as sessões restantes e envia o aviso.
5. Os envios, consentimentos e erros ficam registrados em um log.

```
Planilha -> Apps Script -> Telegram -> Paciente
               |
               +-> Log
```

## Funcionalidades

- Avisos quando restam 3 sessões ou menos, na última e no encerramento
- Controle para não repetir o mesmo aviso
- Cadastro por link de uso único
- Consentimento com data e cancelamento pelo comando `/parar`
- Validação dos dados antes do envio
- Trava contra execuções simultâneas
- Verificação diária e leitura de cadastros a cada 5 minutos

## Tecnologias

Google Sheets, Google Apps Script (JavaScript) e Telegram Bot API.

## Como usar

1. Crie um bot com o @BotFather no Telegram.
2. Crie uma planilha no Google Sheets e abra **Extensões > Apps Script**.
3. Cole o conteúdo de `Codigo.gs` e salve.
4. Em **Configurações do projeto > Propriedades do script**, crie `TELEGRAM_TOKEN`.
5. Recarregue a planilha e use o menu **Clinica**: opção 1 para preparar, 6 e 7 para cadastrar, 4 para enviar, 5 e 8 para automatizar.

## Como usei IA no projeto

Usei o Claude (Anthropic) como apoio em todo o desenvolvimento:

| Etapa | Minha parte | Apoio da IA |
|---|---|---|
| Ideia | Identifiquei o problema e propus a automação | Comparou a viabilidade com outras ideias minhas |
| Ferramentas | Decidi seguir com a solução gratuita | Recomendou Sheets, Apps Script e Telegram |
| Código | Instalei e configurei | Escreveu o código e os testes simulados |
| Testes reais | Executei na planilha e no Telegram | Orientou a correção das dificuldades |
| Evolução | Questionei como cadastrar vários pacientes | Propôs e implementou o cadastro por link |

A IA foi usada para construir a solução. A automação em si não usa IA: as regras são fixas e previsíveis.

## Testes

Os arquivos `teste-avisos.js` e `teste-cadastro.js` simulam os serviços do Google e do Telegram. Com o Node.js instalado:

```
node teste-avisos.js
node teste-cadastro.js
```

## Limitações

- Protótipo, demonstrado somente com dados fictícios.
- O paciente precisa usar o Telegram.
- Quem receber o link antes do paciente pode se vincular no lugar dele.
- As respostas do bot podem levar alguns minutos.

## Privacidade

O token do bot não fica no código. Um uso real exige adequação à LGPD, controle de acesso à planilha e avaliação da clínica.

## Próximos passos

- Resumo diário para a atendente
- Resposta imediata com webhook
- Envio pela API oficial do WhatsApp
