# Design: Publicacao de Email e Mensagem Mobile via Exchange

**Data:** 2026-04-13

## Objetivo
Publicar duas mensagens independentes no RabbitMQ a partir do producer atual:
- requisicao de email
- mensagem para celular

A entrega sera feita por uma exchange `direct` para permitir roteamento por `routing key`.

## Arquitetura
- Exchange: `notifications_exchange` (tipo `direct`, `durable: true`)
- Filas:
  - `send_email_queue` (`durable: true`, `x-queue-type: quorum`)
  - `mobile_messages_queue` (`durable: true`, `x-queue-type: quorum`)
- Bindings:
  - `send_email_queue` <- `email.send`
  - `mobile_messages_queue` <- `mobile.send`

## Fluxo de Publicacao
1. Conectar no RabbitMQ e criar channel.
2. `assertExchange` para `notifications_exchange`.
3. `assertQueue` para as duas filas.
4. `bindQueue` das filas para as `routing keys`.
5. Publicar duas mensagens com `channel.publish` e `persistent: true`.
6. Fechar conexao com pequeno delay para garantir flush.

## Payloads
- Email: `{ to, subject, text }`
- Mobile: `{ phoneNumber, text }`

## Erros e Observabilidade
- Em erro, manter comportamento atual: logar `Erro no producer` e sair com codigo `1`.
- Em sucesso, logar cada mensagem enfileirada e as rotas usadas.

## Testes
Usar Node test runner (`node:test`) com mock de `amqplib` para validar:
- configuracao de exchange/filas/bindings
- publicacoes com routing key correta
- opcoes `persistent: true`