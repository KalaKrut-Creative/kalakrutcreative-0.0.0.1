const net = require('net');

const client = new net.Socket();
const port = 5432;
const host = 'db.prisma.io';

client.connect(port, host, () => {
  console.log(`Connection to ${host}:${port} successful!`);
  client.end();
});

client.on('error', (err) => {
  console.error(`Error connecting to ${host}:${port}: ${err.message}`);
  process.exit(1); // Exit with error code
});

// Set a timeout in case the connection hangs
client.setTimeout(5000, () => {
    console.error('Connection timed out.');
    client.destroy();
    process.exit(1);
});