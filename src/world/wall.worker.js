import { buildWall } from './wallmesh.js';
onmessage = ({ data: { key, sec, grid, step } }) => { const m = buildWall(sec, grid, step); postMessage({ key, m }, [m.pos.buffer, m.n8.buffer, m.rk.buffer, m.idx.buffer]); };
