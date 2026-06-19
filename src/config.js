import dotenv from 'dotenv';
dotenv.config();

export default {
  mc: {
    host: process.env.MC_HOST || 'localhost',
    port: parseInt(process.env.MC_PORT) || 25565,
    version: (() => {
      const v = process.env.MC_VERSION;
      if (!v || v === 'false' || v === 'undefined') return undefined;
      return v;
    })(),
  },
  server: {
    port: parseInt(process.env.PORT) || 3000,
  },
  discord: {
    token: process.env.DISCORD_TOKEN || '',
    channelId: process.env.DISCORD_CHANNEL_ID || '',
  },
};
