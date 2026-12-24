import { useState } from "react";
import Chapters from "./components/Chapters";
import Field from "./components/Field";
import Footer from "./components/Footer";
import Frames from "./components/Frames";
import Hero from "./components/Hero";
import Lightbox from "./components/Lightbox";
import Nav from "./components/Nav";
import { usePhotoRoute } from "./hooks";

export default function App() {
  const { id, open, close } = usePhotoRoute();
  const [all, setAll] = useState(false);
  const from = (archive: boolean) => (next: string) => {
    setAll(archive);
    open(next);
  };
  return (
    <>
      <a className="skip" href="#photos">Skip to the photos</a>
      <Nav />
      <main>
        <Hero onOpen={from(false)} />
        <Field onOpen={(next, every) => from(every)(next)} />
        <Chapters onOpen={from(false)} />
        <Frames onOpen={from(true)} />
      </main>
      <Footer />
      {id && <Lightbox id={id} all={all} onGo={open} onClose={close} />}
    </>
  );
}
