/**
 * A server-to-client C1 packet with a sub code, for the packets the generated set
 * (`versions/shared/packets/ServerToClientPackets.ts`) lacks or knows with an older length.
 * The dispatcher matches code, sub code and length (`createSocket.ts`), and listeners read the
 * DataView themselves, so a definition only carries the header.
 */
export function defineServerPacket<Name extends string>(name: Name, code: number, subCode: number, length: number | undefined) {
  return class {
    buffer!: DataView;
    static readonly Name = name;
    static readonly HeaderType = 'C1HeaderWithSubCode';
    static readonly HeaderCode = 0xc1;
    static readonly Direction = 'ServerToClient';
    static readonly Length = length;
    static readonly LengthSize = 1;
    static readonly DataOffset = 2;
    static readonly Code = code;
    static readonly SubCode = subCode;

    constructor(buffer?: DataView) {
      if (buffer) this.buffer = buffer;
    }
  };
}
