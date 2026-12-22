import dns from 'node:dns';
import net from 'node:net';

export default defineNitroPlugin(() => {
  dns.setDefaultResultOrder('ipv4first');
  net.setDefaultAutoSelectFamily(false);
});
