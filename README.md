# Blazhko modulation in an RR Lyrae star

**[Open the interactive model](https://debraheem.github.io/blazhko_modulation_visualizer/)**

Each page remembers its controls, current phase and play or pause state when you switch views in the same browser tab. The browser stores only the settings for this session. A direct link starts with the model in the link. On a first visit playback starts automatically unless your device requests reduced motion. Reset restores the starting view of the selected star or mode.

On Surface and Interior, **Blazhko only** holds the pulse phase fixed and sweeps through one modulation cycle in nine seconds at 1×. Adjust the pulse slider to compare the same part of each pulsation. Speed changes playback from 0.25× to 8×. The Dipole plots already follow the Blazhko phase at a chosen point in the pulse. The Model 2742 movies have their own playback speed control.

Choose one of four reference stars to follow a growing dipole on the full-amplitude radial pulsation of a MESA model. The buttons switch the surface, light curves, dipole plots and mode labels together.

| Reference | Model and cycle | Leading orders | Band | Model beat (d) | Observed modulation (d) | First harmonic of maximum light (mmag) |
|---|---|---|---|---:|---:|---:|
| [V783 Cyg](https://debraheem.github.io/blazhko_modulation_visualizer/?star=V783) | 2720, 489 | (0, 221) | Kepler | 14.917 | 27.667 | 39.75 |
| [Z CVn](https://debraheem.github.io/blazhko_modulation_visualizer/?star=ZCVn) | 2720, 489 | (0, 221) | V | 14.917 | 22.931 | 150.33 |
| [OGLE-02456](https://debraheem.github.io/blazhko_modulation_visualizer/?star=OGLE02456) | 2742, 317 | (0, 197) | I | 37.339 | 37.479 | 21.75 |
| [OGLE-01078](https://debraheem.github.io/blazhko_modulation_visualizer/?star=OGLE01078) | 2742, 317 | (0, 198) | I | 28.903 | 27.697 | 71.62 |

The orders label the leading low-frequency component of the model dipole. Photometry alone cannot identify the mode of the observed star. At each modulation phase we find the brightest point of the pulse. The semiamplitude of the first Fourier harmonic of these maxima sets the pole-on model scale. We choose phase zero at the bright maximum of the fitted sinusoid.

## [Inside a pulsating star](https://debraheem.github.io/blazhko_modulation_visualizer/interior/)

The **Interior** tab shows the selected model’s internal motion. Click on the whole-star mass profile to center a shell, or drag across the plot to set its boundaries. Drag on the detailed profiles to narrow the interval. Choose a region from the menu to return to the core, the hydrogen-burning shell or the envelope.

**Displacement by mass** shows radial displacement at the positive pole and horizontal displacement at the equator by default. Check **Use one angle for both components** to sample both at the same angle θ from the positive pole. The radial displacement is ξᵣ cos θ, positive outward. The horizontal displacement is ξₕ sin θ, positive northward. Peak amplitudes use absolute values. The slider changes only the detailed plots and their readout. The axes stay fixed for comparison.

Play moves the same material faces in both views. The solid **Shell edges** can be white, black or the original gray. Auto uses white on a dark background and black on a light background. The dashed reference outline has its own switch. Each displacement readout keeps the same unit and decimal precision throughout playback for a given shell.

**Cutaway thickness** spreads the selected layers apart on screen while keeping the outer radius fixed. Thin shells start at 50% of the outer radius and can expand to 75%. Wider intervals keep their physical proportions. The Width slider selects the actual mass interval.

**Exaggeration** uses a single factor throughout playback. Its maximum depends on the selected mass interval, the displayed thickness and the motion components. The viewer checks the largest pulse compression between adjacent mass points and bounds the dipole differences over both cycles. It keeps a 5% margin below the calculated limit, with a minimum of 1× and a maximum of 500,000×. The radial pulse cannot drive the cutaway through the origin. A dipole translation can still move the core across the center. The table and color scales keep their physical units.

The radial pulse is measured from each layer’s time-averaged radius. At latitude λ the dipole adds ξᵣ sin λ along the radius and ξₕ cos λ toward the north. Color gives the signed dipole components. To see the physical proportions, set motion to **1×** and clear **Expand thin layers**. The default follows the pulse and beat at their calculated frequency ratio. **Pulsation only** holds the beat phase fixed. Each single-phase view samples the solution along one direction in phase space.

The interior uses the revised cycles and GYRE basis described below. The peak polar temperature perturbation is fixed at 0.01% for every dipole. This common normalization allows comparisons across the seven growing solutions. The surface animations use amplitudes fitted to photometry.

## [Power in the Blazhko side peaks](https://debraheem.github.io/blazhko_modulation_visualizer/#spectra)

The two panels show the power on either side of the fundamental or one of its harmonics. Each panel uses the pulsation frequency of its own light curve. Choose the star on the surface viewer or select V355 Lyr or V450 Lyr in the spectra section. The [2742 comparisons](https://debraheem.github.io/blazhko_modulation_visualizer/2742.html#spectra) include all six dipoles and both periods of the double modulation in OGLE-14592.

The spectra use cycles 489 and 317 with the revised GYRE treatment of the local temperature gradient and the convective response at cell faces (82a7200d). We use the original stellar fits and determine the pole-on dipole amplitude again from the first harmonic of maximum light. The movies, surface viewer and earlier period tables retain their original solutions.

A single dipole changes both the amplitude and phase of the fundamental in the light curve. Each change alone gives equal power in the two side peaks to first order. Their interference increases the power in one peak and decreases it in the other. The relative phase follows from the computed dipole. Neither peak is fitted separately.

[Six comparisons (PDF)](docs/spectra.pdf) · [Side-peak powers (CSV)](docs/spectra.csv) · [Model 2742 and OGLE (CSV)](docs/spectra-2742.csv)

## Using the viewer

The viewer opens at 60° so both hemispheres are visible. The left disk shows the dipole displacement as a percentage of the mean stellar radius.

- Under **Dipole alone**, choose temperature change or radius change. Both radius options show the same displacement, with a color scale in solar radii or percent of the cycle-mean radius (6.364 R☉ for 2720 and 6.067 R☉ for 2742). At colatitude ϑ the dipole adds ξᵣ cos ϑ to the radius of the radial pulsation at that instant. Gold marks inward displacement and cyan marks outward displacement. Dark purple marks zero. Changing the motion magnification leaves these values unchanged.
- Drag the viewing angle from one pole through the equator to the other pole. The disk-integrated dipole signal goes through zero at 90°.
- On Surface the pulsation timescale follows model time. Switching back from Blazhko only selects the nearest pulse with the chosen phase. Drag the time slider to pause. Step by one pulse to compare the surface at the same pulsation phase. The space bar toggles playback when the page has focus. The arrow keys step through a pulse.
- Compare the brightening in millimagnitudes, then follow the maxima and minima over one modulation cycle. Drag either long light curve to set the modulation phase. Each series uses its own period.
- The five comparison GIFs play independently of the interactive model. They show the pole-on calibration. Downloads retain the original colors. The page follows the system theme and offers light and dark modes.

## [Dipole plots](https://debraheem.github.io/blazhko_modulation_visualizer/dipole.html)

Play advances the Blazhko phase with one complete pulsation on the horizontal axis. Drag across any panel to read all four quantities. The plots open at the strongest positive polar temperature perturbation. The close view covers 80 minutes before through 40 minutes after maximum light. Small dots mark the original surface samples.

On the V783 Cyg scale the polar temperature rises 4.61% above the radial solution 20.36 minutes before mean maximum light. It drops to 1.06% at maximum light. The peak spans 27.67 minutes at half height. At the temperature peak, the pole has moved outward by 0.0200% of the mean radius.

The [downloads](https://debraheem.github.io/blazhko_modulation_visualizer/dipole.html#downloads) include MP4, GIF, PDF and CSV files for each star. The CSV files give one row per surface sample at each of 40 evenly spaced Blazhko phases and the phase of the temperature peak. The radial displacement is positive outward at the positive pole. Horizontal displacement is positive toward that pole at the equator. Brightening is positive for an increase in light. Only this last quantity depends on viewing angle. The downloads use 60°.

## [Model 2742](https://debraheem.github.io/blazhko_modulation_visualizer/2742.html)

The page opens on OGLE-02456. Choose any of the six growing dipoles or combine the two fastest-growing ones. The left column reconstructs the selected OGLE modulation in the I band. The right column uses the calculated periods of model 2742. The observed variation of maximum light fixes the displayed scale. Fitting both amplitudes together changes their values relative to the individual fits.

The [OGLE Galactic bulge archive](https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/blg/rrlyr/) supplies the comparison photometry (Soszyński et al. [2014](https://arxiv.org/abs/1410.1542), [2019](https://arxiv.org/abs/2001.00025)). The model uses the Bessell I response from the [SVO Filter Profile Service](https://svo2.cab.inta-csic.es/theory/fps/index.php?id=Generic/Bessell.I). The two interactive OGLE examples use fitted curves. The archive photometry stays with OGLE.

## What the model calculates

The model 2720 dipole couples (0, 221) and (1, 202). For model 2742 the leading pairs are (0, 197) with (0, 190) and (0, 198) with (0, 189). The radial periods are 0.677151 and 0.623420 d respectively.

We fit the two quadratures of the model dipole brightening with 8 pulsation harmonics for OGLE-02456 and 9 for OGLE-01078. The observed modulation fits use 10 and 12, respectively. We compared 17 model orders from 4 to 100, withholding one of five successive time intervals at a time. We kept the measured periods fixed, fitted the mean stellar pulse and drift on the training data and used the first harmonic of maximum light to set the scale and phase of the model dipole. The selected orders gave the smallest weighted RMS errors on the withheld intervals, 13.29 and 26.17 mmag. This compares representations of the dipole at the measured periods. The animations use the actual model periods.

The surface temperature and displacements use the same amplitude and phase at all 717 native samples. Their peak polar temperature amplitudes are 6.29% and 19.23%. The larger scale is a substantial extrapolation of linear theory. These examples illustrate the observed modulation amplitude. A linear Floquet calculation does not predict saturation.

The reconstruction of V783 Cyg and the Figure 6 comparison with V355 Lyr use [Benkő et al. (2014)](https://doi.org/10.1088/0067-0049/213/2/31). The Z CVn curve uses the published coefficients from [Skarka et al. (2018)](https://doi.org/10.1093/mnras/stx2737).

## Files and units

Open [docs/index.html](docs/index.html) with its adjacent files in a browser. GitHub Pages serves the same directory from the main branch. No package installation or build is needed.

- `series.js` and `ogle.js` contain only the surface samples, photometric fits and calibration values used in this viewer. Periods and elapsed times are in days.
- Each row of `fields` gives the native phase, radius in solar radii, effective temperature in kelvin and three pairs of real and imaginary components. These are fractional polar temperature, radial displacement and horizontal displacement. The displacements are in solar radii. Add `phase0` to the plotted phase to sample the native grid.
- `light` and `obs` contain the mean magnitude and the real and imaginary parts of the first modulation coefficient at uniformly spaced pulsation phases. Both use the phase origin of their own mean maximum light. The model coefficient includes the pole-on disk projection.
- `interior/` holds the shell viewer. It loads one generated data file per model on demand. In `data/2720.js` and `data/2742.js`, `grid` contains enclosed mass in solar masses, mean radii in km, the pulse phase grid, the radial excursions in m at the original material faces and the displacement basis. Each entry in `modes` gives the peak coefficients in m, the complex periodic state and the phase drift per pulse. Arrays are base64-encoded little-endian floats. Mass, mean radius, phase and complex state use double precision.
- `viewer.js` evaluates the surface and photometry in the browser. The radial pulse uses 100 harmonics in both models. Kepler exposures average 29.4 minutes. The photometry excludes the illustrative shading on the disks.

The site uses local scripts, styles and images. There are no tracking scripts, forms, server-side calculations or keys. Visitors can download the plotted data. GitHub Pages serves the files according to [its publishing and HTTPS settings](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).

The dipole disk and the interior cutaways use the Managua palette from [Fabio Crameri’s Scientific colour maps](https://doi.org/10.5281/zenodo.1243862). The palette’s MIT notice is included in [managua.js](docs/managua.js).

## Citation

© 2026 Ebraheem Farag. If you use the viewer, its figures, or its results, please cite [Farag, E. (2026). *Blazhko modulation in an RR Lyrae star* (software)](https://github.com/Debraheem/blazhko_modulation_visualizer). [Citation metadata](CITATION.cff)
