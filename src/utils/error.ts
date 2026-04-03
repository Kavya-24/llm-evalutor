/**
 * Example of a custom named error.
 *
 * Usage:
 *   throw new EvaluationError('Evaluation failed due to ...');
 *
 *   try {
 *     // code
 *   } catch (err) {
 *     if (err instanceof EvaluationError) {
 *       // handle
 *     }
 *   }
 */
export class EvaluationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EvaluationError';
  }
}