import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCallback, useRef, useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import OhmsLaw from '../simulations/physics/OhmsLaw';
import SimplePendulum from '../simulations/physics/SimplePendulum';
import LawsOfReflection from '../simulations/physics/LawsOfReflection';
import AcidBaseIndicators from '../simulations/chemistry/AcidBaseIndicators';
import PhScale from '../simulations/chemistry/PhScale';
import SeparationOfMixtures from '../simulations/chemistry/SeparationOfMixtures';
import PlantCell from '../simulations/biology/PlantCell';
import DigestiveSystem from '../simulations/biology/DigestiveSystem';
import Photosynthesis from '../simulations/biology/Photosynthesis';
import { periodExact } from '../simulations/physics/pendulum.logic';
import { bubblesIn } from '../simulations/biology/photosynthesis.logic';

// Same recording rules as the real workspace: unique labels, returns { ok }.
function Harness({ Sim }) {
  const [obs, setObs] = useState([]);
  const ref = useRef([]);
  const record = useCallback((o) => {
    if (ref.current.some((x) => x.label === o.label)) return { ok: false, reason: 'duplicate' };
    ref.current = [...ref.current, o];
    setObs(ref.current);
    return { ok: true };
  }, []);
  return (
    <>
      <Sim api={{ record, observations: obs }} />
      <ul data-testid="obs">{obs.map((o) => <li key={o.label}>{`${o.label}|${o.value}`}</li>)}</ul>
    </>
  );
}
const rows = () => within(screen.getByTestId('obs')).queryAllByRole('listitem').map((li) => li.textContent);
const setRange = (el, v) => fireEvent.change(el, { target: { value: String(v) } });

afterEach(() => { vi.useRealTimers(); });
const fake = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
const tick = async (ms) => { await act(async () => { vi.advanceTimersByTime(ms); }); };

describe("Ohm's law simulation", () => {
  test('shows meter readings that follow I = V / R and records a reading', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={OhmsLaw} />);
    expect(screen.getByText('Ammeter').nextSibling.textContent).toContain('0.600');
    setRange(screen.getByLabelText('Resistance (R)'), 20);
    expect(screen.getByText('Ammeter').nextSibling.textContent).toContain('0.300');
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(rows()).toEqual(['Current at V = 6.0 V, R = 20 Ω|0.300']);
  });
  test('an open switch gives no current and refuses to record', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={OhmsLaw} />);
    await user.click(screen.getByRole('button', { name: 'Open the switch' }));
    expect(screen.getByText('Ammeter').nextSibling.textContent).toContain('0.000');
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(screen.getByText(/Close the switch first/)).toBeInTheDocument();
    expect(rows()).toEqual([]);
  });
  test('0 V cannot be recorded; duplicates are refused; the graph counts points', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={OhmsLaw} />);
    const v = screen.getByLabelText('Battery voltage (V)');
    setRange(v, 0);
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(screen.getByText(/above 0 V/)).toBeInTheDocument();
    setRange(v, 4);
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(screen.getByText(/already recorded this reading/)).toBeInTheDocument();
    expect(rows()).toHaveLength(1);
    expect(screen.getByRole('img', { name: /Voltage against current.*1 recorded point\./ })).toBeInTheDocument();
  });
});

describe('simple pendulum simulation', () => {
  test('swings 20 oscillations, measures the period accurately and records it', async () => {
    fake();
    render(<Harness Sim={SimplePendulum} />);
    setRange(screen.getByLabelText(/Length of pendulum/), 0.25);
    fireEvent.change(screen.getByLabelText('Simulation speed'), { target: { value: '10' } });
    expect(screen.getByRole('button', { name: 'Record time period' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Start swinging/ }));
    await tick(4000);
    expect(screen.getByText('20 / 20')).toBeInTheDocument();
    const rec = screen.getByRole('button', { name: 'Record time period' });
    expect(rec).toBeEnabled();
    fireEvent.click(rec);
    const [label, value] = rows()[0].split('|');
    expect(label).toBe('Time period at L = 0.25 m');
    expect(Math.abs(Number(value) / periodExact(0.25, 9.81, 10) - 1)).toBeLessThan(0.002);
  });
  test('the Moon changes g, the label and the measured period', async () => {
    fake();
    render(<Harness Sim={SimplePendulum} />);
    setRange(screen.getByLabelText(/Length of pendulum/), 0.25);
    fireEvent.change(screen.getByLabelText('Where is the experiment done?'), { target: { value: 'moon' } });
    fireEvent.change(screen.getByLabelText('Simulation speed'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /Start swinging/ }));
    await tick(10000);
    fireEvent.click(screen.getByRole('button', { name: 'Record time period' }));
    const [label, value] = rows()[0].split('|');
    expect(label).toBe('Time period at L = 0.25 m (Moon)');
    expect(Number(value)).toBeGreaterThan(2.4); // ≈ 2.47 s: much slower than on Earth
  });
  test('controls are locked while swinging and a large angle shows a warning', async () => {
    fake();
    render(<SimplePendulum api={{ record: vi.fn(), observations: [] }} />);
    setRange(screen.getByLabelText('Starting angle'), 40);
    expect(screen.getByText(/Amplitudes above about 15°/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start swinging/ }));
    expect(screen.getByLabelText(/Length of pendulum/)).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByLabelText(/Length of pendulum/)).toBeEnabled();
  });
});

describe('laws of reflection simulation', () => {
  test('you must measure ∠r before recording; then ∠r equals ∠i', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={LawsOfReflection} />);
    setRange(screen.getByLabelText('Angle of incidence (∠i)'), 40);
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(screen.getByText(/Measure the angle of reflection/)).toBeInTheDocument();
    expect(rows()).toEqual([]);
    await user.click(screen.getByRole('button', { name: /Measure ∠r/ }));
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(rows()).toEqual(['Angle of reflection for i = 40°|40']);
  });
  test('changing the angle hides the old measurement', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={LawsOfReflection} />);
    await user.click(screen.getByRole('button', { name: /Measure ∠r/ }));
    expect(screen.getByText('Angle of reflection ∠r').nextSibling.textContent).toContain('35');
    setRange(screen.getByLabelText('Angle of incidence (∠i)'), 50);
    expect(screen.getByText('Angle of reflection ∠r').nextSibling.textContent).toContain('?');
  });
  test('the image tab: image distance equals object distance', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={LawsOfReflection} />);
    await user.click(screen.getByRole('tab', { name: 'Image in a mirror' }));
    setRange(screen.getByLabelText(/Distance of the object/), 8);
    expect(screen.getByRole('img', { name: /8 centimetres in front.*8 centimetres behind/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record reading' }));
    expect(rows()).toEqual(['Image distance for object at 8 cm|8']);
  });
  test('the light source can be moved with the keyboard', async () => {
    render(<Harness Sim={LawsOfReflection} />);
    const handle = screen.getByRole('slider', { name: 'Angle of incidence' });
    expect(handle).toHaveAttribute('aria-valuenow', '35');
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(handle).toHaveAttribute('aria-valuenow', '36');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle).toHaveAttribute('aria-valuenow', '34');
  });
});

describe('acid-base indicators simulation', () => {
  test('adding phenolphthalein to lemon juice gives colourless; to soap gives pink; records the result', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={AcidBaseIndicators} />);
    await user.click(screen.getByRole('radio', { name: 'Phenolphthalein' }));
    await user.click(screen.getByRole('button', { name: /^Lemon juice/ }));
    await user.click(screen.getByRole('button', { name: /^Soap/ }));
    expect(screen.getByText('Colourless')).toBeInTheDocument();
    expect(screen.getByText('Pink')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Record' })[0]);
    expect(rows()).toEqual(['Lemon juice + Phenolphthalein|Colourless']);
    expect(screen.getByText('Recorded')).toBeInTheDocument();
  });
  test('a tube that already has an indicator must be rinsed before testing again', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={AcidBaseIndicators} />);
    await user.click(screen.getByRole('button', { name: /^Vinegar/ }));
    await user.click(screen.getByRole('radio', { name: 'Methyl orange' }));
    await user.click(screen.getByRole('button', { name: /^Vinegar/ }));
    expect(screen.getByText(/already has an indicator/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fresh sample of Vinegar' }));
    await user.click(screen.getByRole('button', { name: /^Vinegar/ }));
    expect(screen.getByText(/Methyl orange/, { selector: 'p.font-medium' })).toBeInTheDocument();
  });
  test('litmus papers: red litmus in soap turns blue; the explanation says what it means', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={AcidBaseIndicators} />);
    await user.click(screen.getByRole('button', { name: /^Soap/ })); // red litmus is selected by default
    expect(screen.getByText('Turns blue')).toBeInTheDocument();
    expect(screen.getByText(/it is basic/)).toBeInTheDocument();
  });
});

describe('pH scale simulation', () => {
  test('estimate with the colour chart, get graded feedback, then record', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={PhScale} />);
    await user.click(screen.getByRole('button', { name: /^Lemon juice/ }));
    await user.click(screen.getByRole('button', { name: '2. Add universal indicator' }));
    await user.click(screen.getByRole('button', { name: 'Check my reading' }));
    expect(screen.getByText(/Click the colour on the chart/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'pH 2, Red' }));
    await user.click(screen.getByRole('button', { name: 'Check my reading' }));
    expect(screen.getByText(/Spot on!/)).toBeInTheDocument();
    expect(screen.getByText(/actual pH of lemon juice is 2.2/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record in observations' }));
    expect(rows()).toEqual(['Lemon juice (universal indicator)|pH 2.2 - acidic']);
  });
  test('a poor estimate is told how far off it was', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={PhScale} />);
    await user.click(screen.getByRole('button', { name: /^Bleach/ }));
    await user.click(screen.getByRole('button', { name: '2. Add universal indicator' }));
    await user.click(screen.getByRole('button', { name: 'pH 7, Green' }));
    await user.click(screen.getByRole('button', { name: 'Check my reading' }));
    expect(screen.getByText(/5\.5 pH units away/)).toBeInTheDocument();
  });
});

describe('separation of mixtures simulation', () => {
  test('the right method separates completely and can be recorded', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={SeparationOfMixtures} />);
    await user.click(screen.getByRole('radio', { name: 'Filtration' }));
    await user.click(screen.getByRole('button', { name: /Separate the mixture/ }));
    expect(screen.getByText('Separated completely')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record observation' }));
    expect(rows()[0]).toMatch(/^Sand \+ water: Filtration\|Separated completely/);
  });
  test('the wrong method explains why it fails', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={SeparationOfMixtures} />);
    await user.click(screen.getByRole('radio', { name: 'Salt + water' }));
    await user.click(screen.getByRole('radio', { name: 'Filtration' }));
    await user.click(screen.getByRole('button', { name: /Separate the mixture/ }));
    expect(screen.getByText('This method does not work here')).toBeInTheDocument();
    expect(screen.getByText(/Salt is dissolved/)).toBeInTheDocument();
  });
  test('a method must be chosen first, and changing mixture clears the old result', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={SeparationOfMixtures} />);
    await user.click(screen.getByRole('button', { name: /Separate the mixture/ }));
    expect(screen.getByText('Choose a separation method first.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Filtration' }));
    await user.click(screen.getByRole('button', { name: /Separate the mixture/ }));
    await user.click(screen.getByRole('radio', { name: 'Oil + water' }));
    expect(screen.queryByText('Separated completely')).not.toBeInTheDocument();
  });
  test('every one of the 6 mixtures can be separated by its proper method through the UI', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={SeparationOfMixtures} />);
    const pairs = [['Sand + water', 'Filtration'], ['Salt + water', 'Evaporation'], ['Iron filings + sand', 'Magnetic separation'], ['Ammonium chloride + salt', 'Sublimation'], ['Oil + water', 'Separating funnel'], ['Husk + grain', 'Winnowing']];
    for (const [m, meth] of pairs) {
      await user.click(screen.getByRole('radio', { name: m }));
      await user.click(screen.getByRole('radio', { name: meth }));
      await user.click(screen.getByRole('button', { name: /Separate the mixture/ }));
      expect(screen.getByText('Separated completely'), `${m} / ${meth}`).toBeInTheDocument();
    }
  });
});

describe('plant cell simulation', () => {
  test('selecting a part shows its function and records it', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={PlantCell} />);
    await user.click(screen.getByRole('button', { name: 'Nucleus' }));
    expect(screen.getByText(/control centre of the cell/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record in observations' }));
    expect(rows()[0]).toMatch(/^Nucleus identified\|/);
    await user.click(screen.getByRole('button', { name: 'Record in observations' }));
    expect(screen.getByText(/already in your observations/)).toBeInTheDocument();
  });
  test('parts in the diagram can be clicked and reached with the keyboard', async () => {
    render(<Harness Sim={PlantCell} />);
    const chloro = screen.getByRole('button', { name: /^Chloroplast\. Chloroplast 3 of 7/ });
    fireEvent.keyDown(chloro, { key: 'Enter' });
    expect(screen.getByText(/capture light energy/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Large central vacuole. Select to read about it.' }));
    expect(screen.getByText(/stores water, nutrients and waste/)).toBeInTheDocument();
  });
  test('identify quiz: asks, grades and keeps score', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={PlantCell} />);
    await user.click(screen.getByRole('button', { name: 'Quiz me' }));
    expect(screen.getByText(/controls the cell and contains DNA/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cell wall' })); // wrong
    expect(screen.getByText(/Not quite/)).toBeInTheDocument();
    expect(screen.getByText('0 / 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await user.click(screen.getByRole('button', { name: 'Chloroplast' })); // correct for question 2
    expect(screen.getByText(/Correct!/)).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });
  test('animal-cell comparison explains what is missing; the 3D tab falls back gracefully without WebGL', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={PlantCell} />);
    await user.click(screen.getByRole('button', { name: 'Compare with animal cell' }));
    expect(screen.getByText(/not found/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: '3D model' }));
    expect(screen.getByText(/3D graphics are not available/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: '2D diagram' }));
    expect(screen.getByRole('group', { name: 'Plant cell diagram' })).toBeInTheDocument();
  });
});

describe('digestive system simulation', () => {
  test('follow rice through the canal; starch is absorbed in the small intestine; record the stage', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={DigestiveSystem} />);
    expect(screen.getByText(/Stage 1 of 6: Mouth/)).toBeInTheDocument();
    expect(screen.getByText('Partly digested')).toBeInTheDocument(); // starch starts in the mouth
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: /Next stage/ }));
    expect(screen.getByText(/Stage 4 of 6: Small intestine/)).toBeInTheDocument();
    expect(screen.getByText('Digested and absorbed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record this stage' }));
    expect(rows()[0]).toMatch(/^Rice: Small intestine\|Starch digested and absorbed/);
  });
  test('changing the food restarts the journey; Previous/Next are bounded', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={DigestiveSystem} />);
    expect(screen.getByRole('button', { name: /Previous/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Next stage/ }));
    await user.selectOptions(screen.getByLabelText('Choose a food'), 'milk');
    expect(screen.getByText(/Stage 1 of 6: Mouth/)).toBeInTheDocument();
    expect(screen.getByText('Fat')).toBeInTheDocument();
    for (let i = 0; i < 6; i++) { const next = screen.getByRole('button', { name: /Next stage/ }); if (!next.disabled) await user.click(next); }
    expect(screen.getByText(/Stage 6 of 6: Rectum/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next stage/ })).toBeDisabled();
  });
  test('clicking an organ jumps to its stage; the liver shows information about bile', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={DigestiveSystem} />);
    await user.click(screen.getByRole('button', { name: /^Stomach/ }));
    expect(screen.getByText(/Stage 3 of 6: Stomach/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Liver' }));
    expect(screen.getByText(/Makes bile/)).toBeInTheDocument();
  });
});

describe('photosynthesis simulation', () => {
  test('a 1-minute fast-forward count gives the modelled rate and can be recorded', async () => {
    fake();
    render(<Harness Sim={Photosynthesis} />);
    expect(screen.getByRole('button', { name: 'Record result' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Count bubbles for 1 minute/ }));
    await tick(11000);
    expect(screen.getByText('60 / 60')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record result' }));
    expect(rows()).toEqual([`Bubbles per minute with lamp at 30 cm|${bubblesIn(30, 60)}`]);
  });
  test('without sodium bicarbonate the count is lower and the label says so', async () => {
    fake();
    render(<Harness Sim={Photosynthesis} />);
    fireEvent.click(screen.getByLabelText(/Add sodium bicarbonate/));
    fireEvent.click(screen.getByRole('button', { name: /Count bubbles for 1 minute/ }));
    await tick(11000);
    fireEvent.click(screen.getByRole('button', { name: 'Record result' }));
    const [label, value] = rows()[0].split('|');
    expect(label).toBe('Bubbles per minute with lamp at 30 cm (no sodium bicarbonate)');
    expect(Number(value)).toBe(bubblesIn(30, 60, { bicarbonate: false }));
    expect(Number(value)).toBeLessThan(bubblesIn(30, 60));
  });
  test('moving the lamp closer raises the intensity reading', () => {
    render(<Harness Sim={Photosynthesis} />);
    setRange(screen.getByLabelText(/Distance of lamp/), 10);
    expect(screen.getByText(/Light intensity \(10 cm/).nextSibling.textContent).toBe('1.00');
    setRange(screen.getByLabelText(/Distance of lamp/), 20);
    expect(screen.getByText(/Light intensity \(10 cm/).nextSibling.textContent).toBe('0.25');
  });
  test('starch test: iodine step turns the sunlit leaf blue-black; both results are recorded', async () => {
    const user = userEvent.setup();
    render(<Harness Sim={Photosynthesis} />);
    await user.click(screen.getByRole('tab', { name: 'Starch test on leaves' }));
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Do the next step' }));
    expect(screen.getByText(/Iodine turns blue-black when starch is present/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record the result for both leaves' }));
    expect(rows()).toEqual(['Iodine test: leaf kept in light|Blue-black: starch present', 'Iodine test: leaf kept in the dark|Stays brown: no starch']);
  });
});
