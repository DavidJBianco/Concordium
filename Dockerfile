FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY module ./module
COPY shared ./shared
COPY server ./server
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24-alpine AS runtime
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# The README's module export copies this directory out of the image.
COPY LICENSE ./dist/module/LICENSE
ENV NODE_ENV=production \
    LISTEN_HOST=0.0.0.0
RUN mkdir /app/backups && chown node:node /app/backups && chmod 700 /app/backups
USER node
EXPOSE 8765
CMD ["node", "dist/server/index.js"]

FROM runtime AS campaigns
USER root
RUN apk add --no-cache rclone
USER node

FROM runtime AS foundry
