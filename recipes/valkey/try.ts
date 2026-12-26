import { redis } from "../runner/redis.ts";

export default redis(/valkey_version:([\d.]+)/);
