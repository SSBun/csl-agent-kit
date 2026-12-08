# Swift Code Style Rules

## Types and State

1. Keep stored state, static constants, and initialization in the type body. Extract only member groups with clear responsibilities into extensions.
2. For read-only access, prefer real state with `private(set)`. Do not add wrappers that only forward the same value.
3. Use lowerCamelCase for properties, `static let`, and `static var`. Use UpperCamelCase for types.
4. Use `T?` by default. Limit `T!` to `IBOutlet`, ObjC interoperability, controlled lifecycles, or test boundaries. Keep its scope minimal.
5. Use `[Element]`, `[Key: Value]`, and `T?`. Avoid equivalent `Array<Element>`, `Dictionary<Key, Value>`, and `Optional<T>` spellings.

## Optionals and Failure Paths

1. Do not use unexplained `!`, `as!`, or `try!`. Use them only with a proven local invariant. Explain the reason there.
2. For existence checks only, use `value != nil`. To obtain the value, use `if let` or `guard let`.
3. If failure exits the current scope, use `guard` early instead of nested conditionals.

```swift
guard let retryCount = Int(text) else {
    return
}
```

## Control Flow

1. For one filter condition in a loop, use `for ... where` instead of an inner `if`.

```swift
for request in requests where request.isRetryable {
    retry(request)
}
```

2. Combine `switch` cases or ranges with identical behavior. Do not link cases using only `fallthrough`.
3. For extensible ObjC/framework enums, use `@unknown default` when a fallback is needed. Do not hide missing known cases with ordinary `default`.

```swift
switch status {
case .ready, .running:
    start()
@unknown default:
    reportUnsupportedStatus()
}
```

## Enums and MARK

1. Put a `///` explanation directly above enum cases that represent state, behavior, or associated values. Explain meaning or results, not just the case name.

```swift
enum RetryDecision {
    /// Allows another retry attempt.
    case retry
}
```

2. Use `// MARK: - <group-name>` before responsibility groups or extensions. Do not use `//MARK:` or `// MARK:-`.

```swift
// MARK: - Retry Actions
```

## Extensions

1. Group multiple methods by function, such as derived state, retry actions, or reporting. Keep members with the same responsibility together.

```swift
// MARK: - Retry Actions

extension RetryState {
    func recordRetry() {
        retryCount += 1
    }
}
```

2. Do not create an extension for one small method. Do not scatter related state and behavior for appearance alone.
3. Give each protocol conformance its own extension. Use the protocol name as MARK. Do not combine unrelated protocols.

```swift
// MARK: - CustomStringConvertible

extension RetryState: CustomStringConvertible {
    var description: String { "RetryState" }
}

// MARK: - Equatable

extension RetryState: Equatable {
    static func == (lhs: RetryState, rhs: RetryState) -> Bool {
        lhs.retryCount == rhs.retryCount
    }
}
```

## Method Layout

1. If a multi-parameter declaration is unclear on one line, split after the opening parenthesis. Put each parameter, the closing parenthesis, and return type on separate lines.

```swift
func retrySummary(
    requestIdentifier: String,
    retryPolicyName: String,
    sourceName: String
) -> String {
    "..."
}
```

2. Do not force short methods onto multiple lines using a fixed character threshold.
3. Omit `get` for read-only computed properties and `-> Void` for no-result methods. In direct construction, omit redundant `.init` from `Type.init(...)`.

## Documentation Comments

1. Use `///` for public or cross-module declarations. Give a short semantic summary, rather than repeating type, method, or case names.

## Scope and Verification

1. Follow established project groups, MARK usage, and member order.
2. Add no single-use wrapper, helper, abstraction, or duplicate state. Do not move, rename, or format unrelated members.
3. Do not move implementations if doing so affects overrides, access control, or compatibility. Keep existing API wrappers during style-only work.
4. Run `git diff --check`. If Swift files support standalone parsing, run `swiftc -parse`. Otherwise explain why parsing was unavailable.
