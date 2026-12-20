// Initial desktop production-build budgets and lab diagnostics from plan §2.
// TBT is recorded as a lab diagnostic only; it is not an INP measurement.
module.exports = {
  ci: {
    collect: {
      staticDistDir: "./out",
      url: ["http://localhost/"],
      numberOfRuns: 3,
      settings: {
        preset: "desktop",
      },
    },
    assert: {
      assertions: {
        "categories:accessibility": ["error", { minScore: 1 }],
        "categories:best-practices": ["warn", { minScore: 0.9 }],
        "categories:seo": ["warn", { minScore: 0.9 }],
        "largest-contentful-paint": ["error", { maxNumericValue: 2500 }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.1 }],
        "total-blocking-time": ["warn", { maxNumericValue: 200 }],
        "resource-summary:document:size": ["error", { maxNumericValue: 150000 }],
        "resource-summary:script:size": ["error", { maxNumericValue: 140000 }],
        "resource-summary:stylesheet:size": ["error", { maxNumericValue: 30000 }],
        "resource-summary:font:size": ["error", { maxNumericValue: 180000 }],
        "resource-summary:font:count": ["error", { maxNumericValue: 2 }],
        "resource-summary:image:size": ["error", { maxNumericValue: 500000 }],
        "resource-summary:third-party:count": ["error", { maxNumericValue: 0 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: "./.lighthouseci/reports",
    },
  },
};
