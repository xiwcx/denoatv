/**
 * Shared type guard utilities for runtime type checking.
 * These functions help narrow TypeScript types at runtime.
 *
 * @module type-guards
 */

/**
 * Type guard to check if an object has a specific property.
 *
 * @param obj - The object to check
 * @param key - The property key to look for
 * @returns `true` if the object has the property, `false` otherwise
 *
 * @example
 * ```typescript
 * const obj = { name: 'test' };
 * if (hasProperty(obj, 'name')) {
 *   console.log(obj.name); // TypeScript knows obj has 'name' property
 * }
 * ```
 */
export function hasProperty<K extends string>(
  obj: unknown,
  key: K
): obj is Record<K, unknown> {
  return typeof obj === 'object' && obj !== null && key in obj;
}

/**
 * Type guard to check if an object has a specific method.
 *
 * @param obj - The object to check
 * @param methodName - The method name to look for
 * @returns `true` if the object has the method, `false` otherwise
 *
 * @example
 * ```typescript
 * const obj = { greet: () => 'hello' };
 * if (hasMethod(obj, 'greet')) {
 *   obj.greet(); // TypeScript knows obj.greet is a function
 * }
 * ```
 */
export function hasMethod<K extends string>(
  obj: unknown,
  methodName: K
): obj is Record<K, (...args: unknown[]) => unknown> {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasProperty(obj, methodName) &&
    typeof obj[methodName] === 'function'
  );
}

/**
 * Type guard to check if an object has a specific object property.
 *
 * @param obj - The object to check
 * @param propertyName - The property name to look for
 * @returns `true` if the object has the property and it's an object, `false` otherwise
 *
 * @example
 * ```typescript
 * const obj = { config: { timeout: 1000 } };
 * if (hasObjectProperty(obj, 'config')) {
 *   console.log(obj.config.timeout); // TypeScript knows obj.config is an object
 * }
 * ```
 */
export function hasObjectProperty<K extends string>(
  obj: unknown,
  propertyName: K
): obj is Record<K, object> {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasProperty(obj, propertyName) &&
    typeof obj[propertyName] === 'object' &&
    obj[propertyName] !== null
  );
}

/**
 * Type guard to check if a value is a non-null object.
 *
 * @param value - The value to check
 * @returns `true` if the value is a non-null object, `false` otherwise
 *
 * @example
 * ```typescript
 * if (isObject(value)) {
 *   // TypeScript knows value is an object
 * }
 * ```
 */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Type guard to check if a value is a string.
 *
 * @param value - The value to check
 * @returns `true` if the value is a string, `false` otherwise
 */
export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

/**
 * Type guard to check if a value is a number.
 *
 * @param value - The value to check
 * @returns `true` if the value is a number, `false` otherwise
 */
export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value);
}

/**
 * Type guard to check if a value is a boolean.
 *
 * @param value - The value to check
 * @returns `true` if the value is a boolean, `false` otherwise
 */
export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}
