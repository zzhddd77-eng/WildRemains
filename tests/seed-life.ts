/** Life captures Math.random on import. Seed it before loading any wildlife module.
 * The test runner uses a fresh process per suite. */
import { random } from '../src/land'

Math.random = random(Number(process.env.WR_TEST_SEED ?? 52268))
