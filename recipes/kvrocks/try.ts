import { redis } from "../runner/redis.ts";

export default redis(/kvrocks_version:([\d.]+)/);
