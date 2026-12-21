FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --no-audit
COPY . .
RUN npm run build && chmod -R a+rX dist && npm prune --omit=dev --offline
FROM node:24-bookworm-slim
ARG REVISION=local
ARG RELEASE_NOTE
ENV APP_REVISION=$REVISION RELEASE_NOTE=$RELEASE_NOTE
LABEL org.opencontainers.image.source="https://github.com/ReimannLabs/ssa-idea-move" org.opencontainers.image.revision=$REVISION
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --chmod=644 support.js lab.js campus.js equipment.js analytics.js placement.js renders.js inventory.js accounts.js package.json server.js results.js planning.js furniture.js owned.js studio.js fontCatalog.json space.js boards.js questions.js ./
ENV NODE_ENV=production DATA_DIR=/data
USER node
EXPOSE 3000
CMD ["node","server.js"]
