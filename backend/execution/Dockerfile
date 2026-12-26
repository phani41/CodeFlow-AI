FROM node:22-alpine
WORKDIR /runner
COPY runner.cjs /runner/runner.cjs
USER 10001:10001
ENTRYPOINT ["node", "/runner/runner.cjs"]
