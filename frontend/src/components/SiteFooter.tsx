import { Link } from "react-router-dom";
import { Seal } from "./Seal";

export function SiteFooter() {
  return <footer className="on-dark">
    <div className="knot-band" aria-hidden="true" />
    <div className="site-footer">
    <div className="page-width footer-grid">
      <div>
        <span className="footer-name"><Seal height={64} whenSeen /><span>Dáil <b>LLM</b></span></span>
        <p>Irish parliamentary debates, a small language model, and a research pilot.</p>
        <a href="https://github.com/abinashprasana/dail-llm" target="_blank" rel="noreferrer">Source on GitHub ↗</a>
      </div>
      <div className="footer-links" aria-label="Explore Dáil LLM">
        <Link to="/ask">Ask the debates</Link>
        <Link to="/lab">Model Lab</Link>
        <Link to="/research">Research</Link>
      </div>
      <div className="footer-credit">
        <p>Historical archive: Alexander Herzog and Slava J. Mikhaylov (2017), Harvard Dataverse.</p>
        <a href="https://doi.org/10.7910/DVN/6MZN76" target="_blank" rel="noreferrer">Dataset DOI ↗</a>
      </div>
    </div>
    </div>
  </footer>;
}
