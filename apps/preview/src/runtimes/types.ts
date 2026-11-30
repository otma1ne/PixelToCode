export interface RenderResult {
  timings: Record<string, number>;
  /** Unmounts the rendered component; called before the next render. */
  dispose?: () => void;
}

/** An error in the generated code itself, shown to the user with its file. */
export class CompileError extends Error {
  constructor(
    message: string,
    readonly file?: string,
  ) {
    super(message);
  }
}
