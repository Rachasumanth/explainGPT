import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

// piper-tts and onnxruntime wheels are built for manylinux x86_64 (tools/deploy/build-voice.mjs), so the function must be x86_64.
export const VOICE_RUNTIME = Runtime.PYTHON_3_12;
export const VOICE_MEMORY_MB = 1536;
// API Gateway cuts a request off at 30 s. A cold start loads a 63 MB model, so the function gets most of that.
export const VOICE_TIMEOUT_SECONDS = 25;

// Where tools/deploy/build-voice.mjs writes the package, relative to the repo root.
export const VOICE_BUILD_DIR = 'voice/build/lambda';

const STUB = `
import json

def handler(event, context):
    # The voice package was not built when this stack was synthesized. The web app treats 503 as "voice down" and speaks with the browser voice.
    return {"statusCode": 503, "headers": {"content-type": "application/json"}, "body": json.dumps({"error": "voice package not built"})}
`;

interface VoiceProps {
  repoRoot: string;
  /** Test hook. Defaults to the build directory. */
  buildDir?: string;
}

/**
 * The Piper voice as a Python Lambda. It has no AWS permissions beyond its own logs: it reads no table and no secret.
 * Without a built package the function is a 503 stub, so `cdk synth` works on a fresh checkout. `npm run deploy` always builds first.
 */
export class Voice extends Construct {
  readonly fn: LambdaFunction;
  readonly packaged: boolean;

  constructor(scope: Construct, id: string, props: VoiceProps) {
    super(scope, id);

    const dir = props.buildDir ?? join(props.repoRoot, VOICE_BUILD_DIR);
    this.packaged = existsSync(join(dir, 'voice_service', 'lambda_handler.py')) && existsSync(join(dir, 'models'));

    const logGroup = new LogGroup(this, 'Logs', { retention: RetentionDays.TWO_WEEKS, removalPolicy: RemovalPolicy.DESTROY });
    this.fn = new LambdaFunction(this, 'Fn', {
      runtime: VOICE_RUNTIME,
      architecture: Architecture.X86_64,
      handler: this.packaged ? 'voice_service.lambda_handler.handler' : 'index.handler',
      code: this.packaged ? Code.fromAsset(dir) : Code.fromInline(STUB),
      memorySize: VOICE_MEMORY_MB,
      timeout: Duration.seconds(VOICE_TIMEOUT_SECONDS),
      logGroup,
      description: 'Piper text to speech for the teacher voice',
    });
  }
}
