// The worker tsconfig does not enable resolveJsonModule; bundled templates are validated at load time.
declare module "*.json" {
  const value: unknown;
  export default value;
}
