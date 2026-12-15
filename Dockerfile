# BUILD IMAGE
FROM node:24-alpine
RUN apk add --no-cache git

RUN corepack enable
RUN corepack prepare yarn@4.19.0 --activate

WORKDIR /opt/sisyfos-audio-controller

COPY . .
RUN yarn install
RUN yarn build
RUN yarn workspaces focus --all --production
RUN yarn cache clean

# DEPLOY IMAGE
FROM node:24-alpine
# Install corepack and use yarn 4.19.0
RUN corepack enable
RUN corepack prepare yarn@4.19.0 --activate
WORKDIR /opt/sisyfos-audio-controller
COPY --from=0 /opt/sisyfos-audio-controller .
EXPOSE 1176/tcp
EXPOSE 1176/udp
EXPOSE 5255/tcp
EXPOSE 5255/udp
CMD ["node", "server/dist/server"]
