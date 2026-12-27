## [Numbers that can't be right] - 2026-12-27

### Added
- **`packages/core`**: `calculateZakat` returns `invalidFields` when a number can't be right, such as a negative amount or a tax rate above 100%. Each one counts as its default. `readFormData` checks a form that comes from outside.

### Fixed
- **Report links**: A link whose report holds a wrong value no longer opens. The page says that it doesn't work.

### Removed
- **`calculateAllMethodologies`**: No product used it, and it applied one nisab standard to every method. Call `calculateZakat` for each method.
