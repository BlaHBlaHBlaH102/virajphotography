import Wordmark from "./Wordmark";

export default function Footer() {
  return (
    <footer className="foot" id="about">
      <div className="wrap">
        <div className="foot-logo">
          <img src="/lens.webp" alt="" width={900} height={462} loading="lazy" />
          <Wordmark />
        </div>
        <p className="about">
          I stare at glass way more than I’d like to admit. It goes back to a telescope my dad gave me, and these days it’s mostly the front of a
          camera. I run Viraj Shah Photography, and I shoot athletes through Nexus Sports Photography.
        </p>
        <a className="foot-mail" href="mailto:virajphotography918@gmail.com">viraj<wbr />photography918<wbr />@gmail.com</a>
        <div className="foot-links">
          <a href="https://viraj-shah.vercel.app/">Portfolio</a>
          <a href="https://www.linkedin.com/in/viraj-shah-49961a318/">LinkedIn</a>
          <a href="#top">Back to the top</a>
        </div>
      </div>
    </footer>
  );
}
