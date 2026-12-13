// The TypeScript build preserves Nest's decorator metadata before Vercel traces
// this entrypoint. The API project must run the build command in vercel.json.
export { default } from '../dist/vercel.js';

// Nest's own JSON middleware must receive the unconsumed request stream.
export const config = { api: { bodyParser: false } };
