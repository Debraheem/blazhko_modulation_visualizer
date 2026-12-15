# Blazhko modulation in an RR Lyrae star

**[Open the interactive model](https://debraheem.github.io/blazhko_modulation_visualizer/)**

Follow a growing dipole on the nonlinear radial pulsation of MESA model 2720. Choose V783 Cyg or Z CVn to compare the model with a reconstructed stellar light curve. The two stars use different photometric bands and amplitude calibrations.

## Using the viewer

The viewer opens at 60° so both hemispheres are visible. The left disk shows the dipole displacement as a percentage of the mean stellar radius.

- Under **Dipole alone**, choose temperature change or radius change. Both radius options show the same displacement, with a color scale in solar radii or percent of the cycle-mean radius (6.364 R☉). At colatitude ϑ the dipole adds ξᵣ cos ϑ to the radius of the radial pulsation at that instant. Gold marks inward displacement and cyan marks outward displacement. Dark purple marks zero. Changing the motion magnification leaves these values unchanged.
- Drag the viewing angle from one pole through the equator to the other pole. The disk-integrated dipole signal goes through zero at 90°.
- Drag the time slider to pause. Step by one pulse to compare the surface at the same pulsation phase. The space bar toggles playback when the page has focus. The arrow keys step through a pulse.
- Compare the brightening in millimagnitudes, then follow the maxima and minima over one modulation cycle. Drag either long light curve to set the modulation phase. Each series uses its own period.
- The three original GIFs play independently of the interactive model. They show the pole-on calibration. Downloads retain the original colors. The page follows the system theme and offers light and dark modes.

## [Dipole plots](https://debraheem.github.io/blazhko_modulation_visualizer/dipole.html)

Play advances the Blazhko phase with one complete pulsation on the horizontal axis. Drag across any panel to read all four quantities. The plots open at the strongest positive polar temperature perturbation. The close view covers 80 minutes before through 40 minutes after maximum light. Small dots mark the original surface samples.

On the V783 Cyg scale the polar temperature rises 4.61% above the radial solution 20.36 minutes before mean maximum light. It drops to 1.06% at maximum light. The peak spans 27.67 minutes at half height. At the temperature peak, the pole has moved outward by 0.0200% of the mean radius.

The [downloads](https://debraheem.github.io/blazhko_modulation_visualizer/dipole.html#downloads) include MP4, GIF, PDF and CSV files for both amplitude choices. The CSV files give one row per surface sample at each of 40 evenly spaced Blazhko phases and the phase of the temperature peak. The radial displacement is positive outward at the positive pole. Horizontal displacement is positive toward that pole at the equator. Brightening is positive for an increase in light. Only this last quantity depends on viewing angle. The downloads use 60°.

## [Model 2742](https://debraheem.github.io/blazhko_modulation_visualizer/2742.html)

Choose one of six growing dipoles or combine the two fastest-growing ones. The left column reconstructs the selected OGLE modulation in the I band. The right column uses the calculated periods of model 2742. The observed variation of maximum light fixes the displayed scale. Fitting both amplitudes together changes their values relative to the individual fits.

The [OGLE Galactic bulge archive](https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/blg/rrlyr/) supplies the comparison photometry (Soszyński et al. [2014](https://arxiv.org/abs/1410.1542), [2019](https://arxiv.org/abs/2001.00025)). The model uses the Bessell I response from the [SVO Filter Profile Service](https://svo2.cab.inta-csic.es/theory/fps/index.php?id=Generic/Bessell.I). Only rendered comparisons are included here.

## What the model calculates

The surface motion and temperature perturbation come from the growing dipole in a full-star Floquet calculation on radial cycle 489. The coupled static GYRE modes have orders (0, 221) and (1, 202). The radial period is 0.677151 d. The dipole phase advances by 16.342° per radial period and the beat takes 14.916875 d. We set the dipole amplitude by matching the variation of maximum light in a pole-on view. The linear calculation does not predict saturation.

| Reference | Band | Observed pulsation | Modulation | Peak polar temperature amplitude |
| --- | --- | ---: | ---: | ---: |
| V783 Cyg | Kepler | 0.620689 d | 27.667 d | 4.61% |
| Z CVn | V | 0.653950 d | 22.931 d | 11.61% |

The reconstruction of V783 Cyg and the Figure 6 comparison with V355 Lyr use [Benkő et al. (2014)](https://doi.org/10.1088/0067-0049/213/2/31). The Z CVn curve uses the published coefficients from [Skarka et al. (2018)](https://doi.org/10.1093/mnras/stx2737).

## Files and units

Open [docs/index.html](docs/index.html) with its adjacent files in a browser. GitHub Pages serves the same directory from the main branch. No package installation or build is needed.

- `series.js` contains only the surface samples, photometric fits and calibration values used in this viewer. Periods and elapsed times are in days.
- Each row of `fields` gives the native phase, radius in solar radii, effective temperature in kelvin and three pairs of real and imaginary components. These are fractional polar temperature, radial displacement and horizontal displacement. The displacements are in solar radii. Add `phase0` to the plotted phase to sample the native grid.
- `light` and `obs` contain the mean magnitude and the real and imaginary parts of the first modulation coefficient at uniformly spaced pulsation phases. Both use the phase origin of their own mean maximum light. The model coefficient includes the pole-on disk projection.
- `viewer.js` evaluates the surface and photometry in the browser. The model uses 100 pulsation harmonics. Kepler exposures average 29.4 minutes. The photometry excludes the illustrative shading on the disks.

The site uses local scripts, styles and images. There are no tracking scripts, forms, server-side calculations or keys. Visitors can download the plotted data. GitHub Pages serves the files according to [its publishing and HTTPS settings](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).

The left disk uses the Managua palette from [Fabio Crameri’s Scientific colour maps](https://doi.org/10.5281/zenodo.1243862). The palette’s MIT notice is included in [viewer.js](docs/viewer.js).

## Citation

© 2026 Ebraheem Farag. If you use the viewer, its figures, or its results, please cite [Farag, E. (2026). *Blazhko modulation in an RR Lyrae star* (software)](https://github.com/Debraheem/blazhko_modulation_visualizer). [Citation metadata](CITATION.cff)
