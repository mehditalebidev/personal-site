set -eu
cd "$(dirname "$0")"
for src in ../sources/DotnetMappersBenchmark/*Mapping ../sources/DotnetMappersSourceGeneratorsBenchmark/RunTimeMapping; do
  d=$(basename "$src")
  mkdir -p "$d"
  cp -r "$src"/. "$d"/
  sed -i 's/net6.0/net10.0/g' "$d"/*.csproj
  sed -i '/^\[SimpleJob/c\[InProcess]\n[WarmupCount(3)]\n[IterationCount(6)]\n[IterationTime(150)]' "$d"/BenchmarkExecuter.cs
  sed -i '/^\[RPlotExporter/d' "$d"/BenchmarkExecuter.cs
  ns=$(sed -n 's/^namespace \(.*\);/\1/p' "$d"/BenchmarkExecuter.cs)
  echo "BenchmarkDotNet.Running.BenchmarkRunner.Run<$ns.BenchmarkExecuter>();" > "$d/Program.cs"
  (cd "$d"; dotnet run -c Release > ../"$d.log" 2>&1) || tail -5 "$d.log"
done
