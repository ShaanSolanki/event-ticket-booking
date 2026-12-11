import { BrowserRouter, Route, Routes } from 'react-router';
import { StyleguidePage } from './pages/StyleguidePage';

/** Routes. The real screens arrive in step 9 (PLAN.md section 8); /styleguide is for design review. */
export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/styleguide" element={<StyleguidePage />} />
        <Route
          path="*"
          element={
            <main className="mx-auto max-w-[1200px] px-6 py-10">
              <h1 className="font-display text-64 font-extrabold uppercase leading-none">Box Office</h1>
              <p className="mt-4 text-ink-2">The screens arrive in the next step. The design system is at /styleguide.</p>
            </main>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
