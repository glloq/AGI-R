import base from './playwright.config';
const server = Array.isArray(base.webServer) ? base.webServer[0]! : base.webServer!;
export default { ...base, webServer: { ...server, command: server.command.replace('npm run build && ', '') } };
