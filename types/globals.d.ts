// Slack supplies React as a page global; Slick bundles JSX with the classic
// transform and never bundles another React runtime.
declare const React: any;

declare namespace JSX {
  interface Element {}
  interface ElementClass {}
  interface IntrinsicElements {
    [name: string]: any;
  }
}
