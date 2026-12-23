export type BehaviorResult<T> = T | null
export type BehaviorNode<TContext, TResult> = (context: TContext) => BehaviorResult<TResult>

/** Priority selector: returns the first action whose condition succeeds. */
export function prioritySelector<TContext, TResult>(
  ...nodes: BehaviorNode<TContext, TResult>[]
): BehaviorNode<TContext, TResult> {
  return context => {
    for (const node of nodes) {
      const result = node(context)
      if (result !== null) return result
    }
    return null
  }
}

export function condition<TContext, TResult>(
  test: (context: TContext) => boolean,
  result: TResult
): BehaviorNode<TContext, TResult> {
  return context => test(context) ? result : null
}
