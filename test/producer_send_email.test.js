const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

function createMockAmqp() {
    const calls = {
        connect: [],
        assertExchange: [],
        assertQueue: [],
        bindQueue: [],
        publish: [],
        close: 0
    };

    const channel = {
        assertExchange: async (...args) => {
            calls.assertExchange.push(args);
        },
        assertQueue: async (...args) => {
            calls.assertQueue.push(args);
        },
        bindQueue: async (...args) => {
            calls.bindQueue.push(args);
        },
        publish: (...args) => {
            calls.publish.push(args);
            return true;
        }
    };

    const connection = {
        createChannel: async () => channel,
        close: () => {
            calls.close += 1;
        }
    };

    return {
        calls,
        amqpLib: {
            connect: async (...args) => {
                calls.connect.push(args);
                return connection;
            }
        }
    };
}

function loadProducerModule(mockAmqp) {
    const producerPath = path.resolve(__dirname, '..', 'producer_send_email.js');
    const amqplibPath = require.resolve('amqplib');

    const previousAmqplibCache = require.cache[amqplibPath];
    const previousProducerCache = require.cache[producerPath];

    require.cache[amqplibPath] = {
        id: amqplibPath,
        filename: amqplibPath,
        loaded: true,
        exports: mockAmqp
    };

    delete require.cache[producerPath];
    const moduleExports = require(producerPath);

    const cleanup = () => {
        delete require.cache[producerPath];
        if (previousProducerCache) {
            require.cache[producerPath] = previousProducerCache;
        }

        if (previousAmqplibCache) {
            require.cache[amqplibPath] = previousAmqplibCache;
        } else {
            delete require.cache[amqplibPath];
        }
    };

    return { moduleExports, cleanup };
}

test('exports runProducer without publishing on import', () => {
    const { amqpLib, calls } = createMockAmqp();
    const { moduleExports, cleanup } = loadProducerModule(amqpLib);

    try {
        assert.equal(typeof moduleExports.runProducer, 'function');
        assert.equal(calls.connect.length, 0, 'importing should not connect to RabbitMQ');
    } finally {
        cleanup();
    }
});

test('runProducer publishes email and mobile messages using exchange routes', async () => {
    const { amqpLib, calls } = createMockAmqp();
    const { moduleExports, cleanup } = loadProducerModule(amqpLib);

    try {
        await moduleExports.runProducer({
            amqpLib,
            exitOnComplete: false,
            shutdownDelayMs: 0
        });

        assert.deepEqual(calls.connect, [['amqp://localhost']]);

        assert.deepEqual(calls.assertExchange, [
            ['notifications_exchange', 'direct', { durable: true }]
        ]);

        assert.deepEqual(calls.assertQueue, [
            ['send_email_queue', { durable: true, arguments: { 'x-queue-type': 'quorum' } }],
            ['mobile_messages_queue', { durable: true, arguments: { 'x-queue-type': 'quorum' } }]
        ]);

        assert.deepEqual(calls.bindQueue, [
            ['send_email_queue', 'notifications_exchange', 'email.send'],
            ['mobile_messages_queue', 'notifications_exchange', 'mobile.send']
        ]);

        assert.equal(calls.publish.length, 2);

        const [emailPublish, mobilePublish] = calls.publish;
        assert.equal(emailPublish[0], 'notifications_exchange');
        assert.equal(emailPublish[1], 'email.send');
        assert.deepEqual(JSON.parse(emailPublish[2].toString('utf8')), {
            to: 'guilherme.silva@okea.com.br',
            subject: 'Enviando email com RabbitMQ',
            text: 'Olá! Esse e-mail foi enfileirado no RabbitMQ.'
        });
        assert.deepEqual(emailPublish[3], { persistent: true });

        assert.equal(mobilePublish[0], 'notifications_exchange');
        assert.equal(mobilePublish[1], 'mobile.send');
        assert.deepEqual(JSON.parse(mobilePublish[2].toString('utf8')), {
            phoneNumber: '+5511999999999',
            text: 'Olá! Essa mensagem para celular foi enfileirada no RabbitMQ.'
        });
        assert.deepEqual(mobilePublish[3], { persistent: true });

        assert.equal(calls.close, 1, 'connection must be closed at the end');
    } finally {
        cleanup();
    }
});
