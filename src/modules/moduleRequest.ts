import type { InProcessApi } from './_api/host';

/** Requests and replies on one installed module channel share a correlation id. */
export function moduleRequest<Reply extends { id: number }>(name: string, valid: (value: Reply) => boolean) {
  type Channel = Pick<InProcessApi, 'onPacket' | 'sendPacket'>;
  let channel: Channel | undefined;
  let serial = 0;
  return {
    install(api?: Channel) { channel = api; },
    request(command: object): Promise<Reply> {
      const api = channel;
      if (!api) return Promise.reject(new Error(name + ' module unavailable'));
      const id = serial = (serial + 1) & 0x7fffffff;
      return new Promise((resolve, reject) => {
        const stop = api.onPacket(bytes => {
          let reply: Reply;
          try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
          if (reply?.id !== id || !valid(reply)) return;
          clearTimeout(timeout);
          stop();
          resolve(reply);
        });
        const timeout = setTimeout(() => { stop(); reject(new Error(name + ' request timed out')); }, 5000);
        try { api.sendPacket(new TextEncoder().encode(JSON.stringify({ ...command, id }))); }
        catch (error) { clearTimeout(timeout); stop(); reject(error); }
      });
    },
  };
}
