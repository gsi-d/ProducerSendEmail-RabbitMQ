#!/usr/bin/env node

const amqp = require('amqplib');

async function runProducer({
    amqpLib = amqp,
    connectionUrl = 'amqp://localhost',
    shutdownDelayMs = 500,
    exitOnComplete = true
} = {}) {
    const connection = await amqpLib.connect(connectionUrl);
    const channel = await connection.createChannel();

    const exchange = 'notifications_exchange';
    const emailQueue = 'send_email_queue';
    const mobileQueue = 'mobile_messages_queue';
    const emailRoutingKey = 'email.send';
    const mobileRoutingKey = 'mobile.send';
    const queueOptions = {
        durable: true,
        arguments: { 'x-queue-type': 'quorum' }
    };

    const emailRequest = {
        to: 'guilherme.silva@okea.com.br',
        subject: 'Enviando email com RabbitMQ',
        text: 'Olá! Esse e-mail foi enfileirado no RabbitMQ.'
    };

    const mobileRequest = {
        phone: '+5547988857537',
        message: 'Olá! Essa mensagem para celular foi enfileirada no RabbitMQ.'
    };

    await channel.assertExchange(exchange, 'direct', { durable: true });
    await channel.assertQueue(emailQueue, queueOptions);
    await channel.assertQueue(mobileQueue, queueOptions);
    await channel.bindQueue(emailQueue, exchange, emailRoutingKey);
    await channel.bindQueue(mobileQueue, exchange, mobileRoutingKey);

    channel.publish(
        exchange,
        emailRoutingKey,
        Buffer.from(JSON.stringify(emailRequest)),
        { persistent: true }
    );

    channel.publish(
        exchange,
        mobileRoutingKey,
        Buffer.from(JSON.stringify(mobileRequest)),
        { persistent: true }
    );

    console.log(` [x] Email publicado em ${exchange} (${emailRoutingKey}):`, emailRequest);
    console.log(` [x] Mensagem mobile publicada em ${exchange} (${mobileRoutingKey}):`, mobileRequest);

    await new Promise(resolve => {
        setTimeout(resolve, shutdownDelayMs);
    });

    connection.close();

    if (exitOnComplete) {
        process.exit(0);
    }
}

async function main() {
    await runProducer();
}

if (require.main === module) {
    main().catch(err => {
        console.error('Erro no producer:', err);
        process.exit(1);
    });
}

module.exports = { runProducer };
