# Gati Gawah (speed witness): idea document

## 1. Theme
Safer Speeds on Rural Roads and Highways.

## 2. Problem
Rural roads and highways run past schools, markets and homes, and vehicles often speed there.
The District Road Safety Committee (DRSC) usually has no measured speeds for such a spot,
so a villager's complaint arrives without evidence.

## 3. Road users and place
Two-wheeler riders, pedestrians and schoolchildren, on village roads, State Highways and
National Highways that pass through habitations.

## 4. Solution
Anyone films the road for 10 minutes on a fixed phone, marks two lines a known distance apart,
and uploads the clip. The software detects and tracks each vehicle and computes its speed.
It reports count, mean, 85th percentile (p85) and share over the limit by vehicle class,
suggests a traffic-calming measure with its IRC reference, and prepares a complaint letter in
Hindi or English with the evidence attached. Faces and number plates are blurred, and plates
are never read.

## 5. Novelty
Estimating speed from video is not new. What this adds is a citizen-to-committee evidence loop
with a before/after check. CoERS's Sanjaya/DDHI platform shows DRSCs where crashes happen;
Gati Gawah adds field speed evidence for that spot and checks whether the fix worked.

## 6. Safety impact and how it is measured
- WHO: a 1% rise in mean speed raises fatal crash risk by about 4%; a pedestrian hit by a car is
  4.5 times more likely to die at 65 km/h than at 50 km/h.
- Measure: change in p85 and in share over the limit between the "before" and "after" runs,
  each with a 90% bootstrap interval.

## 7. Evidence
- India 2024 (MoRTH, as reported by PolicyEdge): 1,77,175 road deaths; 70.8% rural;
  two-wheeler users 46.2%; pedestrians 20.6%; over-speeding about 70%.
- Our own field measurement from a village road: to be added after filming.

## 8. Feasibility
- Deployers: DRSCs, district DDHI teams, NGOs, school management committees.
- Cost: no paid software. A phone, a measuring tape and a laptop.
- Open source under AGPL-3.0.

## Sources
- https://www.who.int/news-room/fact-sheets/detail/road-traffic-injuries
- https://www.policyedge.in/p/morth-road-accidents-report-2024-highways-over-speeding-and-young-adults-remain-key-risks
- https://coers.iitm.ac.in/ddhi-2-2/
