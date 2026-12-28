declare namespace Cloudflare {
  interface Env {
    CAMPUSFIX_MANAGERS?: string;
    WA_APP_SECRET?: string;
    WA_VERIFY_TOKEN?: string;
    WA_ACCESS_TOKEN?: string;
    WA_PHONE_ID?: string;
    WA_GRAPH_VERSION?: string;
    TWILIO_TRIAL_AUTH_TOKEN?: string;
    TWILIO_TRIAL_FROM?: string;
    TWILIO_TRIAL_UNTIL?: string;
    TRIAL_SEAL_KEY?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
