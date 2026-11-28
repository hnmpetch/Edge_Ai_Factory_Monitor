# Host server + built UI. nginx (see docker-compose.yml) sits in front of this.
FROM node:22-bookworm-slim

WORKDIR /app

# The rig library is a file: dependency on ./vendor/mocking-machine, which
# scripts/fetch-lib.sh (npm run setup) prepares before the build.
COPY package.json package-lock.json ./
COPY vendor ./vendor
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

ENV PORT=8090 \
    NODE_ENV=production
EXPOSE 8090

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Runs as root so it can open the passed-through serial device (/dev/ttyUSB0 is usually group dialout/uucp).
CMD ["node_modules/.bin/tsx", "server/index.ts"]
