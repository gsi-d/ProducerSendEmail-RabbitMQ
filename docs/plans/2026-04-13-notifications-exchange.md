# Notifications Exchange Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Atualizar o producer para publicar email e mensagem mobile em uma exchange `direct` com filas separadas e `routing keys` distintas.

**Architecture:** O script cria uma exchange `notifications_exchange`, garante as duas filas quorum (`send_email_queue` e `mobile_messages_queue`), faz os bindings por `routing key` e publica duas mensagens com persistencia. O fluxo permanece simples, com encerramento da conexao apos publicacao.

**Tech Stack:** Node.js 21, `amqplib`, `node:test`, `assert`.

---

### Task 1: Preparar teste automatizado do producer

**Files:**
- Create: `C:/Users/OKEA/Documents/Guilherme/PDI/2026/Practice Projects/ProducerSendEmail/test/producer_send_email.test.js`
- Modify: `C:/Users/OKEA/Documents/Guilherme/PDI/2026/Practice Projects/ProducerSendEmail/package.json`
- Test: `C:/Users/OKEA/Documents/Guilherme/PDI/2026/Practice Projects/ProducerSendEmail/test/producer_send_email.test.js`

**Step 1: Write the failing test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { runProducer } from '../producer_send_email.js';

// Espera que exchange/filas/bindings/publicacoes sejam chamadas.
```

**Step 2: Run test to verify it fails**

Run: `node --test test/producer_send_email.test.js`
Expected: FAIL porque `runProducer` ainda nao exporta/nao possui o fluxo com exchange.

**Step 3: Write minimal implementation support for testability**

```js
async function runProducer({ amqpLib = amqp, exitOnComplete = true } = {}) {
  // fluxo de publicacao
}
module.exports = { runProducer };
```

**Step 4: Run test to verify it passes**

Run: `node --test test/producer_send_email.test.js`
Expected: PASS.

**Step 5: Commit**

```bash
git add test/producer_send_email.test.js package.json producer_send_email.js
git commit -m "feat: publish email and mobile messages via exchange"
```

Se o diretorio nao for um repositório Git, pular este passo.

### Task 2: Implementar exchange e publicacao com routing keys

**Files:**
- Modify: `C:/Users/OKEA/Documents/Guilherme/PDI/2026/Practice Projects/ProducerSendEmail/producer_send_email.js`
- Test: `C:/Users/OKEA/Documents/Guilherme/PDI/2026/Practice Projects/ProducerSendEmail/test/producer_send_email.test.js`

**Step 1: Write the failing test**

```js
assert.equal(calls.assertExchange[0].name, 'notifications_exchange');
assert.deepEqual(calls.publish.map((p) => p.routingKey), ['email.send', 'mobile.send']);
```

**Step 2: Run test to verify it fails**

Run: `node --test test/producer_send_email.test.js`
Expected: FAIL com mismatch de chamadas esperadas.

**Step 3: Write minimal implementation**

```js
await channel.assertExchange(exchange, 'direct', { durable: true });
await channel.bindQueue(emailQueue, exchange, emailRoutingKey);
await channel.bindQueue(mobileQueue, exchange, mobileRoutingKey);
channel.publish(exchange, emailRoutingKey, Buffer.from(JSON.stringify(emailRequest)), { persistent: true });
channel.publish(exchange, mobileRoutingKey, Buffer.from(JSON.stringify(mobileRequest)), { persistent: true });
```

**Step 4: Run test to verify it passes**

Run: `node --test test/producer_send_email.test.js`
Expected: PASS.

**Step 5: Commit**

```bash
git add producer_send_email.js test/producer_send_email.test.js
git commit -m "feat: route email and mobile messages through direct exchange"
```

Se o diretorio nao for um repositório Git, pular este passo.

### Task 3: Verificacao final

**Files:**
- Test: `C:/Users/OKEA/Documents/Guilherme/PDI/2026/Practice Projects/ProducerSendEmail/test/producer_send_email.test.js`

**Step 1: Run full test command**

Run: `node --test`
Expected: PASS com todos os testes verdes.

**Step 2: Run producer manually (ambiente com RabbitMQ local)**

Run: `node producer_send_email.js`
Expected: logs de duas publicacoes e encerramento sem erro.

**Step 3: Optional validation no RabbitMQ Management**

- Confirmar exchange `notifications_exchange`.
- Confirmar filas `send_email_queue` e `mobile_messages_queue` vinculadas corretamente.
- Confirmar mensagens roteadas para cada fila.

**Step 4: Commit**

```bash
git add .
git commit -m "test: add coverage for exchange-based producer flow"
```

Se o diretorio nao for um repositório Git, pular este passo.